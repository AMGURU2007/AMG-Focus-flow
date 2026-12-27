/**
 * AMG Focus Flow — Task Time-Window Engine & Analytics Aggregator
 * Pure JS (no React Native imports) so it can be unit-tested in Node directly.
 */

export function pad2(n) {
  return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
}

export function formatDateYYYYMMDD(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatTimeHHMM(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function isValidHHMM(str) {
  if (!str || typeof str !== 'string') return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(str.trim());
}

export function isValidDateYYYYMMDD(str) {
  if (!str || typeof str !== 'string') return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(str.trim());
}

export function hhmmToMinutes(hhmm) {
  if (!isValidHHMM(hhmm)) return 0;
  const [h, m] = hhmm.trim().split(':').map(Number);
  return h * 60 + m;
}

export function minutesToHHMM(totalMinutes) {
  const clamped = ((Math.round(Number(totalMinutes) || 0) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function subtractMinutesFromHHMM(hhmm, mins) {
  const base = hhmmToMinutes(hhmm);
  const delta = Math.max(0, Number(mins) || 0);
  return minutesToHHMM(Math.max(0, base - delta));
}

export function addMinutesToHHMM(hhmm, mins) {
  const base = hhmmToMinutes(hhmm);
  const delta = Math.max(0, Number(mins) || 0);
  return minutesToHHMM(Math.min(1439, base + delta));
}

export function formatTime12h(hhmm) {
  if (!isValidHHMM(hhmm)) return hhmm || '';
  const [h, m] = hhmm.trim().split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

export function formatDurationHMS(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

export function formatHoursMinutes(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDecimalHours(totalMinutes) {
  return (Math.max(0, Number(totalMinutes) || 0) / 60).toFixed(1);
}

export function getDynamicGreeting(date = new Date()) {
  const hour = (date instanceof Date ? date : new Date(date)).getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 17) return 'Good afternoon,';
  return 'Good evening,';
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatHeaderDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${WEEKDAY_SHORT[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function getMonthDaysMatrix(year, monthIndex) {
  // Monday-first 7-column grid
  const firstDay = new Date(year, monthIndex, 1);
  const jsWeekday = firstDay.getDay(); // 0=Sun..6=Sat
  const leadingBlanks = (jsWeekday + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      day,
      dateStr: `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function getStartOfWeekMonday(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = d.getDay(); // 0=Sun..6=Sat
  const diff = (jsDay + 6) % 7;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getStartOfMonth(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Algorithm 1: Exact Time-Window Task Visibility
 * visible_from_time <= currentTime <= due_time AND is_completed = 0
 * Sorted by pin_to_widget DESC, priority DESC, due_time ASC
 */
export function getActiveWindowTasks(tasks = [], todayDate, currentTime) {
  return (tasks || [])
    .filter((t) => {
      if (Number(t.is_completed) === 1) return false;
      if (t.status === 'ABSENT' || t.attendance_status === 'ABSENT') return false;
      const isRoutine = t.task_type === 'ROUTINE';
      const isActiveDate =
        isRoutine ||
        (t.scheduled_date <= todayDate && (!t.end_date || todayDate <= t.end_date));
      if (!isActiveDate) return false;
      const startT = t.from_time || t.visible_from_time || '00:00';
      const endT = t.to_time || t.due_time || '23:59';
      return startT <= currentTime && currentTime <= endT;
    })
    .sort((a, b) => {
      const pinDiff = Number(b.pin_to_widget || 0) - Number(a.pin_to_widget || 0);
      if (pinDiff !== 0) return pinDiff;
      const prioDiff = Number(b.priority || 1) - Number(a.priority || 1);
      if (prioDiff !== 0) return prioDiff;
      return String(a.to_time || a.due_time).localeCompare(String(b.to_time || b.due_time));
    });
}

/**
 * Unified Widget Active Feed:
 * Combines uncompleted Daily Routine Tasks, Task Reminders, and Meeting / Call Reminders
 * (`is_completed = 0` / `is_done = 0` AND `status != 'ABSENT'`), prioritizing items active right now.
 */
export function buildWidgetActiveFeed(tasks = [], reminders = [], todayDate = '', currentTime = '00:00') {
  const feed = [];

  (tasks || []).forEach((t) => {
    if (Number(t?.is_completed) === 1) return;
    if (t?.status === 'ABSENT' || t?.attendance_status === 'ABSENT') return;
    const isRoutine = t?.task_type === 'ROUTINE';
    const isTodayOrActive =
      isRoutine ||
      !todayDate ||
      (t?.scheduled_date <= todayDate && (!t?.end_date || todayDate <= t?.end_date)) ||
      t?.scheduled_date === todayDate;
    if (!isTodayOrActive) return;

    const startT = t.from_time || t.visible_from_time || '00:00';
    const endT = t.to_time || t.due_time || '23:59';
    const inWindow = startT <= currentTime && currentTime <= endT;

    feed.push({
      id: String(t.id),
      title: String(t.title || 'Task'),
      dueTime: startT !== '00:00' ? startT : endT,
      badge: isRoutine ? '🔁' : '⚡',
      kind: isRoutine ? 'ROUTINE' : 'TASK',
      isCompleted: false,
      inWindow: inWindow ? 1 : 0,
      pinWeight: Number(t.pin_to_widget || 0),
    });
  });

  (reminders || []).forEach((r) => {
    if (Number(r?.is_done) === 1) return;
    if (r?.status === 'ABSENT') return;
    const isTodayOrRepeating =
      Number(r?.repeat_daily) === 1 ||
      !todayDate ||
      String(r?.reminder_date || '') === todayDate ||
      String(r?.reminder_date || '') >= todayDate;
    if (!isTodayOrRepeating) return;

    const rType = r?.reminder_type || 'REMINDER';
    const badge = rType === 'MEETING' ? '📅' : rType === 'CALL' ? '📞' : '⏰';

    feed.push({
      id: `rem_${r.id}`,
      title: String(r.title || 'Reminder'),
      dueTime: r.reminder_time || '09:00',
      badge,
      kind: rType,
      isCompleted: false,
      inWindow: String(r?.reminder_date || '') === todayDate || Number(r?.repeat_daily) === 1 ? 1 : 0,
      pinWeight: 1,
    });
  });

  return feed.sort((a, b) => {
    if (b.inWindow !== a.inWindow) return b.inWindow - a.inWindow;
    if (a.kind === 'ROUTINE' && b.kind !== 'ROUTINE') return -1;
    if (b.kind === 'ROUTINE' && a.kind !== 'ROUTINE') return 1;
    if (b.pinWeight !== a.pinWeight) return b.pinWeight - a.pinWeight;
    return String(a.dueTime || '').localeCompare(String(b.dueTime || ''));
  });
}

/**
 * Per-Day Time Split: returns today's scheduled task/routine time slots sorted chronologically.
 */
export function computeDailyTimeSplit(tasks = [], tracks = [], todayDate = '') {
  const trackMap = {};
  (tracks || []).forEach((tr) => {
    trackMap[Number(tr.id)] = tr;
  });

  return (tasks || [])
    .filter((t) => {
      if (t.task_type === 'ROUTINE') return true;
      return t.scheduled_date <= todayDate && (!t.end_date || todayDate <= t.end_date);
    })
    .map((t) => {
      const fromTime = t.from_time || t.visible_from_time || '09:00';
      const toTime = t.to_time || t.due_time || '10:00';
      const durationMin = Math.max(15, hhmmToMinutes(toTime) - hhmmToMinutes(fromTime));
      const tr = trackMap[Number(t.track_id)];
      return {
        id: t.id,
        title: t.title,
        fromTime,
        toTime,
        slotLabel: `${formatTime12h(fromTime)}–${formatTime12h(toTime)}`,
        durationMin,
        durationLabel: formatHoursMinutes(durationMin),
        color: tr?.color_hex || '#FF5A36',
        trackName: tr?.name || 'General',
        isRoutine: t.task_type === 'ROUTINE',
        routineGroup: t.routine_group || '',
        attendanceStatus: t.attendance_status || (Number(t.is_completed) === 1 ? 'COMPLETED' : 'PENDING'),
        isCompleted: Number(t.is_completed) === 1,
      };
    })
    .sort((a, b) => String(a.fromTime).localeCompare(String(b.fromTime)));
}

/**
 * Tasks whose `to_time` has ended today and still need a Done vs Absent completion check.
 */
export function getTasksNeedingCompletionCheck(tasks = [], todayDate, currentTime) {
  return (tasks || []).filter((t) => {
    if (Number(t.is_completed) === 1) return false;
    if (t.attendance_status === 'ABSENT' || t.attendance_status === 'COMPLETED') return false;
    const isActiveToday =
      t.task_type === 'ROUTINE' ||
      (t.scheduled_date <= todayDate && (!t.end_date || todayDate <= t.end_date));
    if (!isActiveToday) return false;
    const endT = t.to_time || t.due_time || '23:59';
    return currentTime >= endT;
  });
}

/**
 * Uncompleted tasks NOT currently inside the active window (upcoming today, future dates, or overdue today).
 */
export function getUpcomingTasks(tasks = [], todayDate, currentTime) {
  return (tasks || [])
    .filter((t) => {
      if (Number(t.is_completed) === 1) return false;
      const isInWindow =
        t.scheduled_date === todayDate &&
        t.visible_from_time <= currentTime &&
        currentTime <= t.due_time;
      return !isInWindow;
    })
    .map((t) => {
      let bucket = 'upcoming';
      if (t.scheduled_date < todayDate || (t.scheduled_date === todayDate && t.due_time < currentTime)) {
        bucket = 'overdue';
      } else if (t.scheduled_date === todayDate && t.visible_from_time > currentTime) {
        bucket = 'later_today';
      }
      return { ...t, windowStatus: bucket };
    })
    .sort((a, b) => {
      const dateCmp = String(a.scheduled_date).localeCompare(String(b.scheduled_date));
      if (dateCmp !== 0) return dateCmp;
      return String(a.due_time).localeCompare(String(b.due_time));
    });
}

export function getCompletedTasks(tasks = []) {
  return (tasks || [])
    .filter((t) => Number(t.is_completed) === 1)
    .sort((a, b) => Number(b.completed_at || 0) - Number(a.completed_at || 0));
}

export function getIncompleteTasksForDate(tasks = [], dateStr) {
  return (tasks || []).filter(
    (t) => Number(t.is_completed) === 0 && t.scheduled_date === dateStr
  );
}

export function computeActiveWindowLabel(activeTasks = [], currentTime = '10:00') {
  if (!activeTasks || activeTasks.length === 0) {
    return `${currentTime} - ${addMinutesToHHMM(currentTime, 120)}`;
  }
  const minFrom = activeTasks.reduce(
    (min, t) => (t.visible_from_time < min ? t.visible_from_time : min),
    activeTasks[0].visible_from_time
  );
  const maxDue = activeTasks.reduce(
    (max, t) => (t.due_time > max ? t.due_time : max),
    activeTasks[0].due_time
  );
  return `${minFrom} - ${maxDue}`;
}

export function getPeriodBounds(period = 'Week', now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (period === 'Day') {
    return { startTs: startOfToday, endTs: startOfToday + 86400000 };
  }
  if (period === 'Month') {
    const start = getStartOfMonth(now).getTime();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    return { startTs: start, endTs: end };
  }
  // Week (Mon..Sun)
  const start = getStartOfWeekMonday(now).getTime();
  return { startTs: start, endTs: start + 7 * 86400000 };
}

export function computeDashboardAnalytics(workLogs = [], tracks = [], settings = {}, now = new Date(), tasks = []) {
  const dailyGoalMin = Math.max(30, Number(settings.daily_focus_goal_min || 300));
  const primaryTrackId = Number(settings.widget_primary_track || 1);

  const trackById = new Map();
  (tracks || []).forEach((tr) => trackById.set(Number(tr.id), tr));

  const goalTracks = (tracks || []).filter(
    (tr) => !Number(tr.is_archived) && tr.goal_type === 'GOAL'
  );

  const completedLogs = (workLogs || []).filter((log) => Number(log.duration_minutes) > 0);

  // Weekly bounds (Mon..Sun of current week)
  const weekStartDate = getStartOfWeekMonday(now);
  const weekStartTs = weekStartDate.getTime();
  const weekEndTs = weekStartTs + 7 * 86400000;
  const todayStr = formatDateYYYYMMDD(now);

  const weekLogs = completedLogs.filter((log) => {
    const ts = Number(log.start_ts);
    const tr = trackById.get(Number(log.track_id));
    if (tr && tr.goal_type === 'CAP') return false;
    return ts >= weekStartTs && ts < weekEndTs;
  });

  // 1. Weekly Time Split (Donut Chart)
  const minutesByTrack = new Map();
  let totalWeeklyMinutes = 0;
  weekLogs.forEach((log) => {
    const tid = Number(log.track_id);
    const mins = Number(log.duration_minutes) || 0;
    minutesByTrack.set(tid, (minutesByTrack.get(tid) || 0) + mins);
    totalWeeklyMinutes += mins;
  });

  const weeklySplit = goalTracks.map((tr) => {
    const mins = minutesByTrack.get(Number(tr.id)) || 0;
    const pct = totalWeeklyMinutes > 0 ? Math.round((mins / totalWeeklyMinutes) * 100) : 0;
    return {
      key: String(tr.id),
      trackId: tr.id,
      name: tr.name,
      shortName: tr.name.replace('Hardware ', '').replace('Personal ', '').replace(' & ', '/'),
      color: tr.color_hex,
      minutes: mins,
      hours: Number((mins / 60).toFixed(1)),
      percentage: pct,
      value: mins,
    };
  });

  // 2. Weekly Focus Liquid Bars (Mon..Sun)
  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const minutesByDay = [0, 0, 0, 0, 0, 0, 0];
  weekLogs.forEach((log) => {
    const d = new Date(Number(log.start_ts));
    const dayIdx = (d.getDay() + 6) % 7;
    minutesByDay[dayIdx] += Number(log.duration_minutes) || 0;
  });

  const weeklyBars = dayLabels.map((label, idx) => {
    const d = new Date(weekStartDate);
    d.setDate(d.getDate() + idx);
    const dateStr = formatDateYYYYMMDD(d);
    const mins = minutesByDay[idx];
    return {
      label,
      dateStr,
      minutes: mins,
      fillRatio: Math.min(1.15, mins / dailyGoalMin),
      isToday: dateStr === todayStr,
    };
  });

  // 3. Monthly Primary Track Progress (e.g. Hardware Internship 42.5 / 80h)
  const monthStartTs = getStartOfMonth(now).getTime();
  const nextMonthStartTs = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const primaryTrack =
    (primaryTrackId ? trackById.get(primaryTrackId) : null) ||
    goalTracks[0] ||
    null;

  const primaryMonthMinutes = primaryTrack
    ? completedLogs
        .filter(
          (log) =>
            Number(log.track_id) === Number(primaryTrack.id) &&
            Number(log.start_ts) >= monthStartTs &&
            Number(log.start_ts) < nextMonthStartTs
        )
        .reduce((sum, log) => sum + (Number(log.duration_minutes) || 0), 0)
    : 0;

  const targetMonthMinutes = primaryTrack ? Math.max(60, Number(primaryTrack.target_minutes || 4800)) : 0;
  const monthlyPrimaryProgress = {
    track: primaryTrack,
    loggedMinutes: primaryMonthMinutes,
    targetMinutes: targetMonthMinutes,
    loggedHours: (primaryMonthMinutes / 60).toFixed(1),
    targetHours: targetMonthMinutes > 0 ? Math.round(targetMonthMinutes / 60) : 0,
    ratio: targetMonthMinutes > 0 ? Math.min(1, primaryMonthMinutes / targetMonthMinutes) : 0,
  };

  // 4. Daily Avg & Streak
  const daysElapsedInWeek = Math.max(1, ((now.getDay() + 6) % 7) + 1);
  const dailyAverageMinutes = Math.round(totalWeeklyMinutes / daysElapsedInWeek);

  const activeDaySet = new Set();
  completedLogs.forEach((log) => {
    const tr = trackById.get(Number(log.track_id));
    if (tr && tr.goal_type === 'CAP') return;
    activeDaySet.add(formatDateYYYYMMDD(new Date(Number(log.start_ts))));
  });
  (tasks || []).forEach((tk) => {
    if (Number(tk.is_completed) !== 1) return;
    if (tk.completed_at) {
      activeDaySet.add(formatDateYYYYMMDD(new Date(Number(tk.completed_at))));
    } else if (tk.scheduled_date) {
      activeDaySet.add(tk.scheduled_date);
    }
  });

  let streakDays = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDaySet.has(formatDateYYYYMMDD(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDaySet.has(formatDateYYYYMMDD(cursor))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // 5. Weekly Task Completion Rate (Mon..Sun scheduled tasks)
  const weekStartStr = formatDateYYYYMMDD(weekStartDate);
  const weekEndDate = new Date(weekStartDate);
  weekEndDate.setDate(weekEndDate.getDate() + 6);
  const weekEndStr = formatDateYYYYMMDD(weekEndDate);

  const weeklyTasks = (tasks || []).filter(
    (tk) => tk.scheduled_date && tk.scheduled_date >= weekStartStr && tk.scheduled_date <= weekEndStr
  );
  const weeklyCompletedCount = weeklyTasks.filter((tk) => Number(tk.is_completed) === 1).length;
  const weeklyTaskRatePct =
    weeklyTasks.length > 0 ? Math.round((weeklyCompletedCount / weeklyTasks.length) * 100) : 0;
  const weeklyTaskStats = {
    total: weeklyTasks.length,
    completed: weeklyCompletedCount,
    ratePct: weeklyTaskRatePct,
  };

  // 6. Peak Focus Hour (most productive hour across work_logs + completed tasks)
  const hourBuckets = new Array(24).fill(0);
  completedLogs.forEach((log) => {
    const tr = trackById.get(Number(log.track_id));
    if (tr && tr.goal_type === 'CAP') return;
    const h = new Date(Number(log.start_ts)).getHours();
    hourBuckets[h] += Number(log.duration_minutes) || 0;
  });
  (tasks || []).forEach((tk) => {
    if (Number(tk.is_completed) !== 1 || !tk.completed_at) return;
    const h = new Date(Number(tk.completed_at)).getHours();
    hourBuckets[h] += 15;
  });

  let bestHour = -1;
  let bestMinutes = 0;
  for (let h = 0; h < 24; h += 1) {
    if (hourBuckets[h] > bestMinutes) {
      bestMinutes = hourBuckets[h];
      bestHour = h;
    }
  }
  const formatHour12 = (hr) => {
    const norm = ((hr % 24) + 24) % 24;
    const suffix = norm >= 12 ? 'PM' : 'AM';
    const h12 = norm % 12 === 0 ? 12 : norm % 12;
    return `${h12}:00 ${suffix}`;
  };
  const peakFocusHour =
    bestHour >= 0 && bestMinutes > 0
      ? {
          hour24: bestHour,
          label: `${formatHour12(bestHour)} – ${formatHour12(bestHour + 1)}`,
          minutes: bestMinutes,
          hasData: true,
        }
      : {
          hour24: null,
          label: 'No sessions yet',
          minutes: 0,
          hasData: false,
        };

  // 7. Consistency Score (0-100)
  const activeDaysThisWeek = weeklyBars.filter((b) => b.minutes > 0).length;
  const dayConsistency = Math.min(1, activeDaysThisWeek / daysElapsedInWeek);
  const streakFactor = Math.min(1, streakDays / 7);
  const taskFactor = weeklyTasks.length > 0 ? weeklyTaskRatePct / 100 : dayConsistency;
  const consistencyScore = Math.round(
    Math.min(100, Math.max(0, dayConsistency * 45 + streakFactor * 25 + taskFactor * 30))
  );

  return {
    dailyGoalMin,
    totalWeeklyMinutes,
    totalWeeklyHoursFormatted: (totalWeeklyMinutes / 60).toFixed(1),
    totalWeeklyHM: formatHoursMinutes(totalWeeklyMinutes),
    weeklySplit,
    weeklyBars,
    monthlyPrimaryProgress,
    dailyAverageMinutes,
    dailyAverageHM: formatHoursMinutes(dailyAverageMinutes),
    streakDays,
    weeklyTaskStats,
    peakFocusHour,
    consistencyScore,
  };
}

/**
 * Bulk task parser supporting JSON array, CSV lines, or plain newline titles.
 */
export function parseBulkTasks(rawText, defaultTrackId, defaultDate, defaultLeadMinutes = 120) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return [];

  const buildTaskObj = (partial) => {
    const title = String(partial.title || '').trim();
    if (!title) return null;
    const dueTime = isValidHHMM(partial.due_time) ? partial.due_time.trim() : '18:00';
    const leadMin = Number.isFinite(Number(partial.lead_minutes))
      ? Number(partial.lead_minutes)
      : Number(defaultLeadMinutes) || 120;
    const visibleFrom = isValidHHMM(partial.visible_from_time)
      ? partial.visible_from_time.trim()
      : subtractMinutesFromHHMM(dueTime, leadMin);

    return {
      title,
      track_id: Number(partial.track_id) || Number(defaultTrackId) || 1,
      scheduled_date: isValidDateYYYYMMDD(partial.scheduled_date)
        ? partial.scheduled_date.trim()
        : defaultDate || formatDateYYYYMMDD(new Date()),
      visible_from_time: visibleFrom,
      due_time: dueTime,
      priority: Number(partial.priority) === 2 ? 2 : 1,
      pin_to_widget: partial.pin_to_widget ? 1 : 0,
    };
  };

  // 1. JSON array format
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) {
      throw new Error('JSON must be an array of task objects.');
    }
    return parsed.map(buildTaskObj).filter(Boolean);
  }

  // 2. CSV or plain newline format
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  // Detect CSV header row
  const firstLower = lines[0].toLowerCase();
  const hasCsvHeader =
    firstLower.includes('title') && (firstLower.includes('due') || firstLower.includes('date'));
  const dataLines = hasCsvHeader ? lines.slice(1) : lines;

  return dataLines
    .map((line) => {
      if (line.includes(',')) {
        const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
        return buildTaskObj({
          title: parts[0],
          scheduled_date: parts[1] && isValidDateYYYYMMDD(parts[1]) ? parts[1] : defaultDate,
          due_time:
            parts[2] && isValidHHMM(parts[2])
              ? parts[2]
              : parts[1] && isValidHHMM(parts[1])
                ? parts[1]
                : '18:00',
          visible_from_time: parts[3] && isValidHHMM(parts[3]) ? parts[3] : undefined,
          priority: parts[4] === '2' || String(parts[4]).toLowerCase() === 'high' ? 2 : 1,
        });
      }
      // Plain text list (strip leading bullets/numbers)
      const cleaned = line.replace(/^([-*•]|\d+[.)])\s+/, '').trim();
      return buildTaskObj({ title: cleaned });
    })
    .filter(Boolean);
}

export function buildCsvTimesheet(workLogs = [], tracks = [], year, monthIndex) {
  const trackMap = new Map();
  (tracks || []).forEach((t) => trackMap.set(Number(t.id), t));

  const monthStart = new Date(year, monthIndex, 1).getTime();
  const monthEnd = new Date(year, monthIndex + 1, 1).getTime();

  const rows = (workLogs || [])
    .filter((l) => Number(l.start_ts) >= monthStart && Number(l.start_ts) < monthEnd && Number(l.duration_minutes) > 0)
    .sort((a, b) => Number(a.start_ts) - Number(b.start_ts));

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  let totalMinutes = 0;
  const header = ['Date', 'Start', 'End', 'Track', 'Duration (min)', 'Duration (hrs)', 'Source', 'Note'].join(',');
  const lines = rows.map((log) => {
    const startDate = new Date(Number(log.start_ts));
    const endDate = log.end_ts ? new Date(Number(log.end_ts)) : startDate;
    const mins = Number(log.duration_minutes) || 0;
    totalMinutes += mins;
    const tr = trackMap.get(Number(log.track_id));
    return [
      formatDateYYYYMMDD(startDate),
      formatTimeHHMM(startDate),
      formatTimeHHMM(endDate),
      escapeCsv(tr ? tr.name : `Track ${log.track_id}`),
      mins,
      (mins / 60).toFixed(2),
      Number(log.is_manual) === 1 ? 'Manual' : 'Timer',
      escapeCsv(log.note || ''),
    ].join(',');
  });

  const summary = ['', '', '', 'MONTHLY TOTAL', totalMinutes, (totalMinutes / 60).toFixed(2), '', ''].join(',');
  return {
    csv: [header, ...lines, summary].join('\n'),
    rowCount: rows.length,
    totalMinutes,
  };
}
