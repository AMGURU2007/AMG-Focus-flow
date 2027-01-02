import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { shouldSuppressNonUrgentWorkAlert } from '../features/audienceMode/audienceMode';
import { isValidHHMM } from './taskWindowEngine';
import { devBus } from '../dev/devBus';

const EVENING_ALERT_ID = 'amg-evening-incomplete-alert';
export const MORNING_PLAN_ALERT_ID = 'amg-morning-plan-alert';
export const NIGHT_REFLECTION_ALERT_ID = 'amg-night-reflection-alert';
export const NIGHT_REFLECTION_CATEGORY = 'NIGHT_REFLECTION_CATEGORY';
export const REFLECT_STRONG_ACTION = 'REFLECT_STRONG';
export const REFLECT_OKAY_ACTION = 'REFLECT_OKAY';
export const REFLECT_DISTRACTED_ACTION = 'REFLECT_DISTRACTED';
export const SMART_PRE_ALERT_CATEGORY = 'SMART_PRE_ALERT';
export const SMART_SNOOZE_ACTION_ID = 'SNOOZE_15';
export const TASK_REMINDERS_CHANNEL_ID = 'amg-task-reminders-v2';
export const DAILY_ROUTINES_CHANNEL_ID = 'amg-daily-routines-v2';
export const MORNING_PLANNING_CHANNEL_ID = 'amg-morning-planning-v2';
export const LEARNING_NUDGE_CHANNEL_ID = 'learning_nudge_channel';
export const LEARNING_NUDGE_CATEGORY = 'LEARNING_NUDGE';
export const LEARNING_NUDGE_START_ACTION = 'START_NOW';
export const LEARNING_NUDGE_SNOOZE_ACTION = 'SNOOZE_5';

const HIGH_SOUND_VIBRATE_CONFIG = {
  // eslint-disable-next-line import/namespace
  importance: Notifications.AndroidImportance?.MAX ?? 5,
  sound: 'default',
  enableVibrate: true,
  vibrationPattern: [0, 250, 200, 250],
  enableLights: true,
  lightColor: '#FF5A36',
  bypassDnd: false,
  // eslint-disable-next-line import/namespace
  lockscreenVisibility: Notifications.AndroidNotificationVisibility?.PUBLIC ?? 1,
};

// Configure foreground presentation lazily — respects device sound/vibrate settings.
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch (err) {
  console.warn('Notification handler setup skipped:', err?.message);
}

export async function ensureNotificationChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Promise.all([
      Notifications.setNotificationChannelAsync(TASK_REMINDERS_CHANNEL_ID, {
        name: 'Task Reminders',
        description: 'Task pre-alerts, reminders, meetings, and calls',
        ...HIGH_SOUND_VIBRATE_CONFIG,
      }),
      Notifications.setNotificationChannelAsync(DAILY_ROUTINES_CHANNEL_ID, {
        name: 'Daily Routines',
        description: 'Recurring daily routine start reminders',
        ...HIGH_SOUND_VIBRATE_CONFIG,
      }),
      Notifications.setNotificationChannelAsync(MORNING_PLANNING_CHANNEL_ID, {
        name: 'Morning Planning',
        description: 'Daily morning planning prompt',
        ...HIGH_SOUND_VIBRATE_CONFIG,
      }),
      Notifications.setNotificationChannelAsync(LEARNING_NUDGE_CHANNEL_ID, {
        name: 'App Limit Nudges',
        description: 'Heads-up learning switch nudges when app timers are reached',
        ...HIGH_SOUND_VIBRATE_CONFIG,
      }),
      Notifications.setNotificationChannelAsync('amg-focus-alerts', {
        name: 'AMG Focus Flow Alerts',
        ...HIGH_SOUND_VIBRATE_CONFIG,
      }),
    ]);
  } catch (err) {
    console.warn('Notification channel setup skipped:', err?.message);
  }
}

export async function getNotificationPermissionStatus() {
  try {
    const res = await Notifications.getPermissionsAsync();
    return res.status;
  } catch {
    return 'undetermined';
  }
}

export async function requestNotificationPermissions() {
  try {
    await ensureNotificationChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.status === 'granted') {
      return { granted: true, status: 'granted' };
    }
    const asked = await Notifications.requestPermissionsAsync();
    return { granted: asked.status === 'granted', status: asked.status };
  } catch (err) {
    console.warn('Notification permission request failed:', err?.message);
    return { granted: false, status: 'error', error: err?.message };
  }
}

/**
 * Algorithm 2: Customizable Daily Incomplete-Task Alert (default 18:00 / 6:00 PM)
 * Only schedules if permission is already granted (or requestIfNeeded=true).
 */
export async function syncEveningIncompleteAlert(
  settings = {},
  todayIncompleteTasks = [],
  { requestIfNeeded = false } = {}
) {
  try {
    await Notifications.cancelScheduledNotificationAsync(EVENING_ALERT_ID).catch(() => {});

    const enabled = String(settings.incomplete_alert_on ?? 'true') === 'true';
    if (!enabled) {
      return { scheduled: false, reason: 'disabled' };
    }

    let status = await getNotificationPermissionStatus();
    if (status !== 'granted') {
      if (!requestIfNeeded) {
        return { scheduled: false, reason: 'permission_not_granted' };
      }
      const res = await requestNotificationPermissions();
      if (!res.granted) {
        return { scheduled: false, reason: 'permission_denied' };
      }
    }

    await ensureNotificationChannel();

    const timeStr = isValidHHMM(settings.incomplete_alert_time)
      ? settings.incomplete_alert_time.trim()
      : '18:00';
    const hasUrgentPending = (todayIncompleteTasks || []).some(
      (t) => Number(t?.priority || 0) >= 2 || String(t?.priority_tag || '').toLowerCase() === 'urgent'
    );
    if (
      !hasUrgentPending &&
      shouldSuppressNonUrgentWorkAlert(
        { priority: 1, title: 'Daily check-in' },
        settings,
        timeStr
      )
    ) {
      return { scheduled: false, reason: 'work_hours_boundary' };
    }
    const [hour, minute] = timeStr.split(':').map(Number);

    const pendingCount = todayIncompleteTasks.length;
    const previewTitles = todayIncompleteTasks
      .slice(0, 2)
      .map((t) => t.title)
      .join(', ');

    const body =
      pendingCount > 0
        ? `${pendingCount} pending: ${previewTitles}${pendingCount > 2 ? '...' : ''}`
        : 'All scheduled tasks checked off! Review tomorrow or wrap up your focus block.';

    await Notifications.scheduleNotificationAsync({
      identifier: EVENING_ALERT_ID,
      content: {
        title: pendingCount > 0 ? "Today's task is not completed" : 'AMG Focus Flow Check-in',
        body,
        sound: 'default',
        data: { type: 'evening_incomplete_check' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: TASK_REMINDERS_CHANNEL_ID,
      },
    });

    return { scheduled: true, time: timeStr, pendingCount };
  } catch (err) {
    console.warn('Could not schedule evening alert:', err?.message);
    return { scheduled: false, reason: 'error', error: err?.message };
  }
}

export async function scheduleTaskWindowReminder(task, settings = {}) {
  try {
    if (String(settings.block_alerts_enabled ?? 'true') !== 'true') return false;
    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') return false;

    const startT = task?.from_time || task?.visible_from_time;
    const endT = task?.to_time || task?.due_time;
    const dateStr = task?.scheduled_date;
    if (!dateStr || !isValidHHMM(startT)) return false;

    const [y, m, d] = dateStr.split('-').map(Number);
    const [sh, sm] = startT.split(':').map(Number);
    const startDate = new Date(y, (m || 1) - 1, d || 1, sh || 0, sm || 0, 0);
    const preMin = Math.max(0, Number(task?.pre_alert_minutes ?? 15));
    const preAlertDate = new Date(startDate.getTime() - preMin * 60000);
    if (shouldSuppressNonUrgentWorkAlert(task, settings, preAlertDate)) {
      return false;
    }

    await ensureNotificationChannel();

    // 1. Pre-alert sound/vibration notification before `from_time`
    if (preAlertDate.getTime() > Date.now() + 10000) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Starts in ${preMin} min · ${task.title}`,
          body: `Scheduled ${startT}–${endT || ''}. Get ready to begin!`,
          sound: 'default',
          data: { taskId: task.id, type: 'task_pre_alert' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: preAlertDate,
          channelId: TASK_REMINDERS_CHANNEL_ID,
        },
      });
    }

    // 2. Post-end completion check (+15 min after `to_time`)
    if (isValidHHMM(endT)) {
      const [eh, em] = endT.split(':').map(Number);
      const endDate = new Date(y, (m || 1) - 1, d || 1, eh || 0, em || 0, 0);
      const checkDate = new Date(endDate.getTime() + 15 * 60000);
      if (checkDate.getTime() > Date.now() + 15000) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Did you complete "${task.title}"?`,
            body: 'Open AMG Focus Flow to mark Completed or Absent.',
            sound: 'default',
            data: { taskId: task.id, type: 'task_completion_check' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: checkDate,
            channelId: TASK_REMINDERS_CHANNEL_ID,
          },
        });
      }
    }
    return true;
  } catch (err) {
    console.warn('Task reminder skipped:', err?.message);
    return false;
  }
}

export async function sendTestAlert() {
  const perm = await requestNotificationPermissions();
  if (!perm.granted) return { sent: false, reason: 'permission_denied' };
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'AMG Focus Flow',
      body: 'Alerts are active! Your evening incomplete-task reminder is synced.',
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: Platform.OS === 'android' ? { channelId: TASK_REMINDERS_CHANNEL_ID } : null,
  });
  return { sent: true };
}

export async function sendSoundVibrationTestNotification() {
  const perm = await requestNotificationPermissions();
  if (!perm.granted) return { sent: false, reason: 'permission_denied' };
  await ensureNotificationChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🔊 AMG Focus Flow Sound & Vibration Check',
      body: 'Default device notification sound & vibration pattern triggered.',
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: Platform.OS === 'android' ? { channelId: TASK_REMINDERS_CHANNEL_ID } : null,
  });
  return { sent: true };
}

export async function scheduleReminderNotification(reminder) {
  devBus.emit('notif.schedule', { id: reminder?.id, at: `${reminder?.reminder_date || 'daily'} ${reminder?.reminder_time || ''}`, title: reminder?.title });
  try {
    const perm = await requestNotificationPermissions();
    if (!perm.granted) return null;
    await ensureNotificationChannel();

    if (!reminder?.title || !isValidHHMM(reminder?.reminder_time)) return null;
    const [hh, mm] = reminder.reminder_time.split(':').map(Number);
    const typeLabel =
      reminder.reminder_type === 'MEETING'
        ? 'Meeting'
        : reminder.reminder_type === 'CALL'
          ? 'Call'
          : 'Reminder';
    const preMin = Math.max(0, Number(reminder.pre_alert_minutes || 0));

    if (Number(reminder.repeat_daily) === 1) {
      return await Notifications.scheduleNotificationAsync({
        content: {
          title: `${typeLabel} · AMG Focus Flow`,
          body: reminder.title,
          sound: 'default',
          data: { type: 'reminder', reminderId: reminder.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: hh,
          minute: mm,
          channelId: TASK_REMINDERS_CHANNEL_ID,
        },
      });
    }

    if (!reminder.reminder_date) return null;
    const [y, m, d] = reminder.reminder_date.split('-').map(Number);
    const triggerDate = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);

    // Optional pre-alert before Meeting / Call / Reminder
    if (preMin > 0) {
      const preDate = new Date(triggerDate.getTime() - preMin * 60000);
      if (preDate.getTime() > Date.now() + 5000) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${typeLabel} in ${preMin} min`,
            body: reminder.title,
            sound: 'default',
            data: { type: 'reminder_pre_alert', reminderId: reminder.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: preDate,
            channelId: TASK_REMINDERS_CHANNEL_ID,
          },
        }).catch(() => {});
      }
    }

    if (triggerDate.getTime() <= Date.now() + 5000) return null;

    return await Notifications.scheduleNotificationAsync({
      content: {
        title: `${typeLabel} · AMG Focus Flow`,
        body: reminder.title,
        sound: 'default',
        data: { type: 'reminder', reminderId: reminder.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: TASK_REMINDERS_CHANNEL_ID,
      },
    });
  } catch (err) {
    console.warn('Reminder notification skipped:', err?.message);
    return null;
  }
}

export async function ensureSmartPreAlertCategory() {
  try {
    await Notifications.setNotificationCategoryAsync(SMART_PRE_ALERT_CATEGORY, [
      {
        identifier: SMART_SNOOZE_ACTION_ID,
        buttonTitle: 'Snooze +15m',
        options: { opensAppToForeground: false },
      },
    ]);
  } catch (err) {
    console.warn('Notification category setup skipped:', err?.message);
  }
}

export async function cancelSmartPreAlerts(ids = []) {
  const list = Array.isArray(ids) ? ids : [];
  await Promise.all(
    list.map((nid) => Notifications.cancelScheduledNotificationAsync(String(nid)).catch(() => {}))
  );
}

/**
 * Smart Pre-Alert Reminder Timer
 * Schedules interval alerts from (targetTime - leadMinutes) up to targetTime.
 * Example: target 18:00 with 30m lead -> notifies at 17:30, 17:40, 17:50, and 18:00.
 */
export async function scheduleSmartPreAlerts({
  enabled = false,
  targetTime = '18:00',
  leadMinutes = 30,
  label = 'Daily Wrap-Up',
  previousIds = [],
} = {}) {
  await cancelSmartPreAlerts(previousIds);
  if (!enabled) {
    return { scheduled: false, ids: [], reason: 'disabled' };
  }
  const cleanTarget = isValidHHMM(targetTime) ? targetTime.trim() : '18:00';
  const cleanLead = Math.max(5, Math.min(180, Number(leadMinutes) || 30));
  const cleanLabel = String(label || 'Daily Wrap-Up').trim() || 'Daily Wrap-Up';

  const perm = await requestNotificationPermissions();
  if (!perm.granted) {
    return { scheduled: false, ids: [], reason: 'permission_denied' };
  }

  await ensureNotificationChannel();
  await ensureSmartPreAlertCategory();

  const [hh, mm] = cleanTarget.split(':').map(Number);
  const now = new Date();
  const targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
  if (targetDate.getTime() <= now.getTime() + 10000) {
    targetDate.setDate(targetDate.getDate() + 1);
  }

  const stepMinutes = cleanLead >= 45 ? 15 : cleanLead >= 20 ? 10 : 5;
  const offsets = [];
  for (let off = cleanLead; off > 0; off -= stepMinutes) {
    offsets.push(off);
  }
  offsets.push(0);

  const ids = [];
  for (const off of offsets) {
    const fireAt = new Date(targetDate.getTime() - off * 60000);
    if (fireAt.getTime() <= Date.now() + 5000) continue;
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: off === 0 ? `${cleanLabel} — Time's Up` : `${cleanLabel} in ${off} min`,
          body:
            off === 0
              ? `Target time (${cleanTarget}) reached. Tap Snooze +15m if plans shifted.`
              : `Pre-alert reminder: wrap up before ${cleanTarget}. Tap Snooze +15m to adjust.`,
          sound: 'default',
          categoryIdentifier: SMART_PRE_ALERT_CATEGORY,
          data: { type: 'smart_pre_alert', targetTime: cleanTarget, offsetMin: off },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireAt,
          channelId: TASK_REMINDERS_CHANNEL_ID,
        },
      });
      ids.push(id);
    } catch (err) {
      console.warn('Smart pre-alert schedule item skipped:', err?.message);
    }
  }

  const startDate = new Date(targetDate.getTime() - cleanLead * 60000);
  const windowStart = `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
  return { scheduled: ids.length > 0, ids, windowStart, targetTime: cleanTarget };
}

export async function cancelReminderNotification(notificationId) {
  devBus.emit('notif.cancel', { id: notificationId });
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // ignore
  }
}

export async function ensureLearningNudgeChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(LEARNING_NUDGE_CHANNEL_ID, {
      name: 'App Limit Nudges',
      description: 'Heads-up learning switch nudges when app timers are reached',
      ...HIGH_SOUND_VIBRATE_CONFIG,
    });
  } catch (err) {
    console.warn('Learning nudge channel setup skipped:', err?.message);
  }
}

export async function ensureLearningNudgeCategory() {
  try {
    await Notifications.setNotificationCategoryAsync(LEARNING_NUDGE_CATEGORY, [
      {
        identifier: LEARNING_NUDGE_START_ACTION,
        buttonTitle: 'Start Now',
        options: { opensAppToForeground: true },
      },
      {
        identifier: LEARNING_NUDGE_SNOOZE_ACTION,
        buttonTitle: '+5 min',
        options: { opensAppToForeground: false },
      },
    ]);
  } catch (err) {
    console.warn('Learning nudge category setup skipped:', err?.message);
  }
}

/**
 * Fires a high-importance heads-up "Reverse-Distraction" Learning Nudge notification.
 */
export async function triggerLearningNudgeNotification({
  appName = 'Instagram',
  minutes = 5,
  task = null,
  packageName = '',
} = {}) {
  try {
    const perm = await requestNotificationPermissions();
    if (!perm.granted) {
      return { sent: false, reason: 'permission_denied' };
    }
    await ensureLearningNudgeChannel();
    await ensureLearningNudgeCategory();

    const safeMin = Math.max(1, Math.round(Number(minutes) || 5));
    const safeApp = String(appName || 'App').trim();
    const taskTitle = String(task?.title || '').trim();
    const title = `⚡ ${safeMin}m on ${safeApp} — Quick Learning Switch!`;
    const body = taskTitle
      ? `You left over "${taskTitle}" today. Tap now to knock out a quick focus sprint!`
      : 'Take a quick 5-minute revision or note review sprint in AMG Focus Flow!';

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        categoryIdentifier: LEARNING_NUDGE_CATEGORY,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: {
          type: 'learning_nudge',
          packageName: String(packageName || ''),
          taskId: task?.id != null ? String(task.id) : '',
          taskTitle,
        },
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: LEARNING_NUDGE_CHANNEL_ID }
          : null,
    });
    return { sent: true, title, body };
  } catch (err) {
    console.warn('Learning nudge send failed:', err?.message);
    return { sent: false, reason: 'error', error: err?.message };
  }
}

/**
 * Daily Morning Planning Notification (default 07:30 AM, customizable in Settings)
 * Tapping opens amgfocusflow://quick/todo directly.
 */
export async function syncMorningPlanningAlert(settings = {}, { requestIfNeeded = false } = {}) {
  try {
    await Notifications.cancelScheduledNotificationAsync(MORNING_PLAN_ALERT_ID).catch(() => {});

    const enabled = String(settings.morning_prompt_enabled ?? 'true') === 'true';
    if (!enabled) {
      return { scheduled: false, reason: 'disabled' };
    }

    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') {
      if (!requestIfNeeded) {
        return { scheduled: false, reason: 'permission_not_granted' };
      }
      const res = await requestNotificationPermissions();
      if (!res.granted) {
        return { scheduled: false, reason: 'permission_denied' };
      }
    }

    await ensureNotificationChannel();

    const timeStr = isValidHHMM(settings.morning_prompt_time)
      ? settings.morning_prompt_time.trim()
      : '05:00';
    const [hour, minute] = timeStr.split(':').map(Number);

    await Notifications.scheduleNotificationAsync({
      identifier: MORNING_PLAN_ALERT_ID,
      content: {
        title: "☀️ Good Morning! What is your today's plan?",
        body: "What is your today's task? Tap to plan your day.",
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'morning_plan', deepLink: 'amgfocusflow://quick/menu' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: MORNING_PLANNING_CHANNEL_ID,
      },
    });

    return { scheduled: true, time: timeStr };
  } catch (err) {
    console.warn('Could not schedule morning planning alert:', err?.message);
    return { scheduled: false, reason: 'error', error: err?.message };
  }
}

/**
 * Daily Routine Start-Time Notifications:
 * Schedules a recurring daily notification at each active routine's exact `from_time`
 * with high-priority device sound & vibration.
 */
export async function scheduleSingleRoutineStartNotification(routineTask, settings = {}) {
  try {
    if (!routineTask || routineTask.task_type !== 'ROUTINE') return false;
    if (String(settings.routine_alerts_enabled ?? 'true') !== 'true') return false;
    const perm = await requestNotificationPermissions();
    if (!perm.granted) return false;
    await ensureNotificationChannel();

    const startStr = routineTask.from_time || routineTask.visible_from_time;
    if (!isValidHHMM(startStr)) return false;
    if (shouldSuppressNonUrgentWorkAlert(routineTask, settings, startStr)) {
      return false;
    }
    const [hour, minute] = startStr.split(':').map(Number);
    const routineName = String(
      routineTask.title || routineTask.routine_group || 'Daily Routine'
    ).trim();

    const id = `amg-routine-${routineTask.id}`;
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title: '⏰ Time to start your routine!',
        body: `Time to start: ${routineName}`,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: {
          type: 'routine_start_alert',
          taskId: routineTask.id,
          deepLink: `amgfocusflow://tasks/start?id=${routineTask.id}`,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: DAILY_ROUTINES_CHANNEL_ID,
      },
    });
    return true;
  } catch (err) {
    console.warn('Single routine notification skipped:', err?.message);
    return false;
  }
}

export async function syncDailyRoutineAlerts(tasks = [], settings = {}) {
  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
    await Promise.all(
      (existing || [])
        .filter((n) => String(n?.identifier || '').startsWith('amg-routine-'))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {}))
    );

    if (String(settings.routine_alerts_enabled ?? 'true') !== 'true') {
      return { scheduled: 0 };
    }
    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') {
      return { scheduled: 0, reason: 'permission_not_granted' };
    }
    await ensureNotificationChannel();

    const routines = (Array.isArray(tasks) ? tasks : []).filter(
      (t) =>
        t?.task_type === 'ROUTINE' &&
        Number(t?.is_completed) === 0 &&
        t?.status !== 'ABSENT' &&
        t?.attendance_status !== 'ABSENT'
    );

    let count = 0;
    for (const r of routines) {
      const startStr = r.from_time || r.visible_from_time;
      if (!isValidHHMM(startStr)) continue;
      if (shouldSuppressNonUrgentWorkAlert(r, settings, startStr)) continue;
      const [hour, minute] = startStr.split(':').map(Number);
      const routineName = String(r.title || r.routine_group || 'Daily Routine').trim();

      await Notifications.scheduleNotificationAsync({
        identifier: `amg-routine-${r.id}`,
        content: {
          title: '⏰ Time to start your routine!',
          body: `Time to start: ${routineName}`,
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.MAX,
          data: {
            type: 'routine_start_alert',
            taskId: r.id,
            deepLink: `amgfocusflow://tasks/start?id=${r.id}`,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: DAILY_ROUTINES_CHANNEL_ID,
        },
      }).catch(() => {});
      count += 1;
    }

    return { scheduled: count };
  } catch (err) {
    console.warn('Routine alerts sync skipped:', err?.message);
    return { scheduled: 0, error: err?.message };
  }
}

/**
 * Spaced-Revision Nudges (1-3-7 Rule):
 * Schedules 3 offline revision notifications (+1 day, +3 days, +7 days) at 9:00 AM
 * (or current time + N days) whenever an exam syllabus topic is marked completed.
 */
export async function cancelSpacedRevisionNotifications(topicId) {
  if (!topicId) return;
  const offsets = [1, 3, 7];
  await Promise.all(
    offsets.map((d) =>
      Notifications.cancelScheduledNotificationAsync(`amg-rev-${topicId}-${d}`).catch(() => {})
    )
  );
}

export async function scheduleSpacedRevisionNotifications({
  topicId,
  topicTitle = 'Topic',
  examTitle = 'Exam',
  examDate = '',
} = {}) {
  try {
    if (!topicId) return { scheduled: 0 };
    await cancelSpacedRevisionNotifications(topicId);

    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') {
      const asked = await requestNotificationPermissions();
      if (!asked.granted) return { scheduled: 0, reason: 'permission_denied' };
    }
    await ensureNotificationChannel();

    let examCutoffTs = Infinity;
    if (examDate && /^\d{4}-\d{2}-\d{2}$/.test(String(examDate).trim())) {
      const [ey, em, ed] = String(examDate).trim().split('-').map(Number);
      examCutoffTs = new Date(ey, (em || 1) - 1, ed || 1, 23, 59, 0).getTime();
    }

    const offsets = [1, 3, 7];
    let scheduled = 0;
    const now = new Date();

    for (const dayOffset of offsets) {
      const fireDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + dayOffset,
        9,
        0,
        0
      );
      if (fireDate.getTime() > examCutoffTs) continue;

      await Notifications.scheduleNotificationAsync({
        identifier: `amg-rev-${topicId}-${dayOffset}`,
        content: {
          title: `🧠 Spaced Revision (+${dayOffset}d) · ${examTitle}`,
          body: `Quick 5-min recall check: "${topicTitle}" (1-3-7 retention rule)`,
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.MAX,
          data: {
            type: 'spaced_revision',
            topicId,
            dayOffset,
            deepLink: 'amgfocusflow://screen/Tasks',
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireDate,
          channelId: TASK_REMINDERS_CHANNEL_ID,
        },
      }).catch(() => {});
      scheduled += 1;
    }

    return { scheduled };
  } catch (err) {
    console.warn('Spaced revision schedule skipped:', err?.message);
    return { scheduled: 0, error: err?.message };
  }
}

export async function ensureNightReflectionCategory() {
  try {
    await Notifications.setNotificationCategoryAsync(NIGHT_REFLECTION_CATEGORY, [
      {
        identifier: REFLECT_STRONG_ACTION,
        buttonTitle: '🔥 Strong',
        options: { opensAppToForeground: false },
      },
      {
        identifier: REFLECT_OKAY_ACTION,
        buttonTitle: '🙂 Okay',
        options: { opensAppToForeground: false },
      },
      {
        identifier: REFLECT_DISTRACTED_ACTION,
        buttonTitle: '😴 Distracted',
        options: { opensAppToForeground: false },
      },
    ]);
  } catch (err) {
    console.warn('Night reflection category setup skipped:', err?.message);
  }
}

/**
 * Daily 10-Second End-of-Day Reflection Notification (default 21:30 / 9:30 PM).
 */
export async function syncNightReflectionAlert(settings = {}, { requestIfNeeded = false } = {}) {
  try {
    await Notifications.cancelScheduledNotificationAsync(NIGHT_REFLECTION_ALERT_ID).catch(() => {});
    const enabled = String(settings.night_reflection_enabled ?? 'true') === 'true';
    if (!enabled) return { scheduled: false, reason: 'disabled' };

    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') {
      if (!requestIfNeeded) return { scheduled: false, reason: 'permission_not_granted' };
      const res = await requestNotificationPermissions();
      if (!res.granted) return { scheduled: false, reason: 'permission_denied' };
    }

    await ensureNotificationChannel();
    await ensureNightReflectionCategory();

    const timeStr = isValidHHMM(settings.night_reflection_time)
      ? settings.night_reflection_time.trim()
      : '21:30';
    const [hour, minute] = timeStr.split(':').map(Number);

    await Notifications.scheduleNotificationAsync({
      identifier: NIGHT_REFLECTION_ALERT_ID,
      content: {
        title: '🌙 10-Second Night Reflection',
        body: 'How was your focus today? Tap 🔥 Strong, 🙂 Okay, or 😴 Distracted.',
        sound: 'default',
        categoryIdentifier: NIGHT_REFLECTION_CATEGORY,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'night_reflection', deepLink: 'amgfocusflow://screen/Home' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: TASK_REMINDERS_CHANNEL_ID,
      },
    });
    return { scheduled: true, time: timeStr };
  } catch (err) {
    console.warn('Night reflection alert skipped:', err?.message);
    return { scheduled: false, reason: 'error', error: err?.message };
  }
}

export async function fireFocusSprintChimeNotification({
  title = '🔔 Sprint Complete!',
  body = 'Time for a short recovery break.',
} = {}) {
  try {
    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') return false;
    await ensureNotificationChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: Platform.OS === 'android' ? { channelId: TASK_REMINDERS_CHANNEL_ID } : null,
    });
    return true;
  } catch {
    return false;
  }
}
