import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, useColorScheme } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  activateStrictFocusLockInDb,
  addBrainDump,
  addExamTopic,
  addManualWorkLog,
  autoMarkOverdueTasksAbsent,
  bulkInsertTasks,
  combineTasksIntoRoutine,
  completeTask,
  createExam,
  createPreset,
  createReminder,
  createStickyNote,
  createTask,
  createTrack,
  createVoiceNote,
  deleteAppTimer,
  deleteBrainDump,
  deleteExam,
  deleteExamTopic,
  deletePreset,
  deleteReminder,
  deleteStickyNote,
  deleteTask,
  deleteTrack,
  deleteVoiceNote,
  deleteWorkLog,
  exportFullWorkspace,
  getActiveTimer,
  getAllSettings,
  getAllTasks,
  getAllWorkLogs,
  getAppTimers,
  getBrainDumps,
  getExamsWithTopics,
  getPresets,
  getRecentReflections,
  getReminders,
  getStickyNotes,
  getTracks,
  getVoiceNotes,
  initDatabase,
  markTaskAttendance,
  restoreFullWorkspace,
  restoreStrictFocusLockInDb,
  setActivePreset,
  setSetting,
  startTimer,
  stopRoutineByName,
  stopTimer,
  toggleAppTimer,
  toggleExamTopicCompleted,
  toggleTaskMit,
  uncompleteTask,
  updateAppTimerLastNudged,
  updatePreset,
  updateReminderDone,
  updateReminderNotificationId,
  updateStickyNote,
  updateTask,
  updateTrack,
  updateVoiceNote,
  updateWorkLogNote,
  upsertAppTimer,
  upsertDailyReflection,
  wipeAllLocalUserData,
} from '../db/database';
import { DEFAULT_CLOUD_CONFIG } from '../config/cloudConfig';
import { startAutoSyncListener, syncPendingUsersToSheet } from '../services/cloudSyncService';
import {
  LEARNING_NUDGE_SNOOZE_ACTION,
  LEARNING_NUDGE_START_ACTION,
  REFLECT_DISTRACTED_ACTION,
  REFLECT_OKAY_ACTION,
  REFLECT_STRONG_ACTION,
  SMART_SNOOZE_ACTION_ID,
  cancelReminderNotification,
  cancelSpacedRevisionNotifications,
  ensureLearningNudgeCategory,
  ensureLearningNudgeChannel,
  ensureNightReflectionCategory,
  requestNotificationPermissions,
  scheduleReminderNotification,
  scheduleSingleRoutineStartNotification,
  scheduleSmartPreAlerts,
  scheduleSpacedRevisionNotifications,
  scheduleTaskWindowReminder,
  syncDailyRoutineAlerts,
  syncEveningIncompleteAlert,
  syncMorningPlanningAlert,
  syncNightReflectionAlert,
} from '../services/notificationService';
import { getActiveNonRepeatingQuote } from '../services/quoteEngine';
import { saveUserPhoneSecure } from '../services/securityService';
import {
  addMinutesToHHMM,
  buildWidgetActiveFeed,
  computeDailyTimeSplit,
  computeDashboardAnalytics,
  formatDateYYYYMMDD,
  formatTimeHHMM,
  getActiveWindowTasks,
  getIncompleteTasksForDate,
  getTasksNeedingCompletionCheck,
} from '../services/taskWindowEngine';
import { computeSevenDayGrowthSeries } from '../services/widgetBlocksService';
import {
  getNativeNudgeTimestamps,
  parseDistractionApps,
  startAppLimitWatcher,
  stopAppLimitWatcher,
  updateWatcherContext,
} from '../services/usageStatsService';
import { deleteRegisteredUser, getDeviceMetadata, registerOrUpdateCurrentUser } from '../services/userRegistryService';
import { buildTheme } from '../theme/tokens';
import { resolveAudienceMode } from '../features/audienceMode/audienceMode';
import { pickPinnedStickyNote, refreshAllPinnedWidgetsFromDb, syncStickyNoteWidget, syncWidgetSnapshot } from '../widget/widgetBridge';

const AppContext = createContext(null);
const TimerTickContext = createContext(0);

export function useTimerSeconds() {
  return useContext(TimerTickContext);
}

export function AppProvider({ children }) {
  const systemColorScheme = useColorScheme();
  const [isReady, setIsReady] = useState(false);
  const [bootError, setBootError] = useState(null);

  const [tracks, setTracks] = useState([]);
  const [presets, setPresets] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [workLogs, setWorkLogs] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [stickyNotes, setStickyNotes] = useState([]);
  const [voiceNotes, setVoiceNotes] = useState([]);
  const [appTimers, setAppTimers] = useState([]);
  const [exams, setExams] = useState([]);
  const [reflections, setReflections] = useState([]);
  const [brainDumps, setBrainDumps] = useState([]);
  const [activeQuote, setActiveQuote] = useState({ id: 1, text: 'Small focused blocks build extraordinary semesters.', author: 'Focus Flow' });
  const [selectedTimerTaskId, setSelectedTimerTaskId] = useState(null);
  const [pendingQuickSticky, setPendingQuickSticky] = useState(false);
  const [pendingDeepLinkRoute, setPendingDeepLinkRoute] = useState(null);
  const [quickAddMode, setQuickAddMode] = useState(null); // null | 'todo' | 'reminder' | 'sticky'
  const [settings, setSettings] = useState({
    is_logged_in: '',
    user_name: '',
    user_phone: '',
    user_email: '',
    user_country: 'India',
    user_state: 'Tamil Nadu',
    theme_mode: 'system',
    color_theme: 'coral',
    custom_accent_hex: '#FF5A36',
    cockpit_mode: 'internship',
    audience_mode: '',
    work_hours_boundary_enabled: 'false',
    work_hours_start: '09:00',
    work_hours_end: '18:00',
    water_goal_glasses: '8',
    water_today_date: '',
    water_today_glasses: '0',
    daily_deep_cap_min: '360',
    home_layout: 'executive',
    home_card_style: 'neumorphic',
    home_corner_radius: '22',
    home_border_glow: 'subtle',
    home_density: 'spacious',
    home_section_order: '["timer","tasks","donut","bars","cap_toggles"]',
    home_show_timer: 'true',
    home_show_tasks: 'true',
    home_show_donut: 'true',
    home_show_bars: 'true',
    home_show_cap_toggles: 'true',
    has_seen_welcome: '0',
    has_completed_onboarding: '0',
    has_completed_tour: '0',
    has_prompted_home_widget: '0',
    morning_prompt_enabled: 'true',
    morning_prompt_time: '05:00',
    routine_alerts_enabled: 'true',
    night_reflection_enabled: 'true',
    night_reflection_time: '21:30',
    widget_bg_photo_uri: '',
    widget_bg_overlay_mode: 'dark',
    widget_bg_overlay_opacity: '0.52',
    strict_focus_lock_active: '0',
    pending_pin_sticky_note_id: '',
    incomplete_alert_time: '18:00',
    incomplete_alert_on: 'true',
    default_lead_minutes: '120',
    daily_focus_goal_min: '300',
    leisure_cap_min: '45',
    focus_mode_enabled: 'false',
    block_alerts_enabled: 'true',
    widget_primary_track: '',
    widget_template_id: 'classic',
    widget_shape: 'card_4x3',
    widget_surface_style: 'minimal_ivory',
    companion_id: 'study_book',
    widget_config_json: '{"showTimer":true,"showRing":true,"showTasks":true,"showScreenTime":true,"showStreak":true,"showStickyBtn":true}',
    sticky_widget_style_json: '{"color":"#FEF08A","fontStyle":"bold","size":"medium","transparency":"frosted","roundness":"rounded"}',
    schedule_mode: 'NORMAL',
    schedule_mode_meta_json: '{"durationDays":7,"subjects":[]}',
    distraction_apps_json: '[{"name":"Instagram","minutes":0},{"name":"Games","minutes":0},{"name":"YouTube","minutes":0}]',
    biometric_lock_enabled: 'false',
    leisure_today_minutes: '0',
    user_account_type: 'PRIMARY',
    user_role_subtitle: '',
    secondary_calendar: 'none',
    regional_calendar_mode: 'auto',
    smart_reminder_enabled: 'false',
    smart_reminder_target_time: '18:00',
    smart_reminder_lead_minutes: '30',
    smart_reminder_label: 'Daily Wrap-Up',
    smart_reminder_notif_ids: '[]',
    home_weekly_card_title: 'Weekly Time Spent',
    home_summary_card_title: 'Focus Snapshot',
    cloud_sync_mode: DEFAULT_CLOUD_CONFIG.mode,
    cloud_endpoint_url: DEFAULT_CLOUD_CONFIG.endpointUrl,
    cloud_user_override: '0',
    cloud_last_sync_ts: '0',
    dev_trigger_step: '1',
    dev_initial_trigger_step: '1',
    dev_lockout_until: '0',
    dev_reveal_key: '995239',
    dev_puzzle_code: '5577',
  });

  const [activeTimer, setActiveTimer] = useState(null);
  const [selectedTimerTrackId, setSelectedTimerTrackId] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [tourVisible, setTourVisible] = useState(false);
  const [devLoginVisible, setDevLoginVisible] = useState(false);
  const [devSession, setDevSession] = useState(null);
  const [celebration, setCelebration] = useState(null);
  const celebTimerRef = useRef(null);

  const tourTargetsRef = useRef({});
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const registerTourTarget = useCallback((id, ref) => {
    if (ref) {
      tourTargetsRef.current[id] = ref;
    } else {
      delete tourTargetsRef.current[id];
    }
  }, []);

  const measureTourTarget = useCallback((id) => {
    return new Promise((resolve) => {
      const target = tourTargetsRef.current[id];
      if (!target || typeof target.measureInWindow !== 'function') {
        resolve(null);
        return;
      }
      try {
        target.measureInWindow((x, y, width, height) => {
          if (width > 0 && height > 0) {
            resolve({ x, y, width, height });
          } else {
            resolve(null);
          }
        });
      } catch {
        resolve(null);
      }
    });
  }, []);

  const loadAllFromDb = useCallback(async () => {
    const [
      nextTracks,
      nextPresets,
      nextTasks,
      nextLogs,
      nextSettings,
      nextTimer,
      nextReminders,
      nextNotes,
      nextVoiceNotes,
      nextQuote,
      nextAppTimers,
      nextExams,
      nextReflections,
      nextBrainDumps,
    ] = await Promise.all([
      getTracks(false),
      getPresets(),
      getAllTasks(),
      getAllWorkLogs(),
      getAllSettings(),
      getActiveTimer(),
      getReminders(),
      getStickyNotes(),
      getVoiceNotes(),
      getActiveNonRepeatingQuote(new Date(), false),
      getAppTimers(),
      getExamsWithTopics(),
      getRecentReflections(30),
      getBrainDumps(),
    ]);

    if (!mountedRef.current) return;

    const todayStr = formatDateYYYYMMDD(new Date());
    if (nextSettings.leisure_today_date !== todayStr) {
      await setSetting('leisure_today_date', todayStr);
      await setSetting('leisure_today_minutes', '0');
      nextSettings.leisure_today_date = todayStr;
      nextSettings.leisure_today_minutes = '0';
    }
    if (nextSettings.water_today_date !== todayStr) {
      await setSetting('water_today_date', todayStr);
      await setSetting('water_today_glasses', '0');
      nextSettings.water_today_date = todayStr;
      nextSettings.water_today_glasses = '0';
    }

    setTracks(nextTracks);
    setPresets(nextPresets);
    setTasks(nextTasks);
    setWorkLogs(nextLogs);
    setSettings(nextSettings);
    setActiveTimer(nextTimer || null);
    setReminders(nextReminders || []);
    setStickyNotes(nextNotes || []);
    setVoiceNotes(nextVoiceNotes || []);
    setAppTimers(nextAppTimers || []);
    setExams(nextExams || []);
    setReflections(nextReflections || []);
    setBrainDumps(nextBrainDumps || []);
    if (nextQuote) setActiveQuote(nextQuote);

    if (nextTimer) {
      setSelectedTimerTrackId(Number(nextTimer.track_id));
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - Number(nextTimer.start_ts)) / 1000)));
    } else {
      setElapsedSeconds(0);
      setSelectedTimerTrackId((prev) => {
        if (prev && nextTracks.some((t) => Number(t.id) === Number(prev))) return prev;
        const primaryId = Number(nextSettings.widget_primary_track || 0);
        const primary = primaryId ? nextTracks.find((t) => Number(t.id) === primaryId) : null;
        return primary ? Number(primary.id) : nextTracks[0] ? Number(nextTracks[0].id) : null;
      });
    }
  }, []);

  const boot = useCallback(async () => {
    try {
      setBootError(null);
      await initDatabase();
      await loadAllFromDb();
      if (mountedRef.current) {
        setIsReady(true);
      }
    } catch (err) {
      console.error('Boot failed:', err);
      if (mountedRef.current) {
        setBootError(err?.message || 'Database failed to initialize.');
        setIsReady(false);
      }
    }
  }, [loadAllFromDb]);

  useEffect(() => {
    const id = setTimeout(() => {
      boot();
    }, 0);
    return () => clearTimeout(id);
  }, [boot]);

  const hasProfile = useMemo(
    () => Boolean(String(settings.user_name || '').trim() && String(settings.user_phone || '').trim()),
    [settings.user_name, settings.user_phone]
  );

  const hasSeenWelcome = settings.has_seen_welcome === '1';
  const hasCompletedOnboarding = settings.has_completed_onboarding === '1';

  const completeWelcome = useCallback(async () => {
    await setSetting('has_seen_welcome', '1');
    setSettings((prev) => ({ ...prev, has_seen_welcome: '1' }));
  }, []);

  const completeOnboarding = useCallback(async () => {
    await setSetting('has_completed_onboarding', '1');
    setSettings((prev) => ({ ...prev, has_completed_onboarding: '1' }));
    if (settings.has_completed_tour !== '1') {
      setTimeout(() => {
        setTourVisible(true);
      }, 450);
    }
  }, [settings.has_completed_tour]);

  const needsSignIn = useMemo(
    () => !hasProfile || settings.is_logged_in === 'false',
    [hasProfile, settings.is_logged_in]
  );

  // Update last active timestamp quietly in local/Supabase user registry (no tasks/logs!)
  useEffect(() => {
    if (!isReady || needsSignIn) return;
    registerOrUpdateCurrentUser({
      name: settings.user_name,
      phone: settings.user_phone,
      email: settings.user_email,
      country: settings.user_country,
      state: settings.user_state,
    }).catch(() => {});
  }, [isReady, needsSignIn]);

  // Request core permissions cleanly once after onboarding completes (zero silent failures)
  useEffect(() => {
    if (!isReady || needsSignIn || !hasCompletedOnboarding) return undefined;
    if (settings.has_requested_initial_perms === '1') return undefined;
    setSetting('has_requested_initial_perms', '1').catch(() => {});
    const id = setTimeout(() => {
      setSettings((prev) => ({ ...prev, has_requested_initial_perms: '1' }));
    }, 0);
    requestNotificationPermissions().catch(() => {});
    return () => clearTimeout(id);
  }, [isReady, needsSignIn, hasCompletedOnboarding, settings.has_requested_initial_perms]);

  useEffect(() => {
    if (!isReady || needsSignIn || devSession || !hasCompletedOnboarding) return undefined;
    const shownCount = Number(settings.tour_shown_count || 0);
    if (settings.has_completed_tour !== '1' || shownCount < 2) {
      const id = setTimeout(() => {
        setTourVisible(true);
      }, 450);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [isReady, needsSignIn, devSession, hasCompletedOnboarding, settings.has_completed_tour, settings.tour_shown_count]);

  useEffect(() => {
    if (!activeTimer) {
      const resetId = setTimeout(() => setElapsedSeconds(0), 0);
      return () => clearTimeout(resetId);
    }
    const update = () => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - Number(activeTimer.start_ts)) / 1000))
      );
    };
    const initId = setTimeout(update, 0);
    const id = setInterval(update, 1000);
    return () => {
      clearTimeout(initId);
      clearInterval(id);
    };
  }, [activeTimer]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowClock(new Date());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  const themeModeSetting = ['system', 'light', 'dark', 'amoled'].includes(settings.theme_mode)
    ? settings.theme_mode
    : 'system';

  const effectiveBaseMode =
    themeModeSetting === 'system'
      ? systemColorScheme === 'dark'
        ? 'dark'
        : 'light'
      : themeModeSetting;

  const themeModeLabel =
    themeModeSetting === 'system'
      ? `${effectiveBaseMode === 'dark' ? 'Dark' : 'Light'} (System)`
      : effectiveBaseMode === 'amoled'
        ? 'AMOLED Pitch Black'
        : effectiveBaseMode === 'dark'
          ? 'Dark'
          : 'Light';

  const theme = useMemo(
    () =>
      buildTheme(effectiveBaseMode, settings.color_theme || 'coral', {
        customAccentHex: settings.custom_accent_hex,
        cardStyle: settings.home_card_style,
        cornerRadius: settings.home_corner_radius,
        borderGlow: settings.home_border_glow,
        density: settings.home_density,
      }),
    [
      effectiveBaseMode,
      settings.color_theme,
      settings.custom_accent_hex,
      settings.home_card_style,
      settings.home_corner_radius,
      settings.home_border_glow,
      settings.home_density,
    ]
  );

  const todayStr = formatDateYYYYMMDD(nowClock);
  const currentTimeStr = formatTimeHHMM(nowClock);

  const trackMap = useMemo(() => {
    const map = {};
    tracks.forEach((t) => {
      map[Number(t.id)] = t;
    });
    return map;
  }, [tracks]);

  const activePreset = useMemo(
    () => presets.find((p) => Number(p.is_active) === 1) || presets[0] || { id: 0, name: 'Normal Week' },
    [presets]
  );

  const activeWindowTasks = useMemo(
    () => getActiveWindowTasks(tasks, todayStr, currentTimeStr),
    [tasks, todayStr, currentTimeStr]
  );

  const dailyTimeSplit = useMemo(
    () => computeDailyTimeSplit(tasks, tracks, todayStr),
    [tasks, tracks, todayStr]
  );

  const pendingCheckTasks = useMemo(
    () => getTasksNeedingCompletionCheck(tasks, todayStr, currentTimeStr),
    [tasks, todayStr, currentTimeStr]
  );

  const activeRoutines = useMemo(() => {
    const map = {};
    tasks.forEach((t) => {
      if (t.task_type === 'ROUTINE') {
        const key = t.routine_group || t.title;
        if (!map[key]) map[key] = [];
        map[key].push(t);
      }
    });
    return Object.entries(map).map(([name, items]) => ({ name, items }));
  }, [tasks]);

  // Auto-mark tasks ABSENT 15 min after `to_time` if still PENDING
  useEffect(() => {
    if (!isReady) return;
    autoMarkOverdueTasksAbsent(todayStr, currentTimeStr)
      .then(async (changed) => {
        if (changed > 0) {
          const nextTasks = await getAllTasks();
          setTasks(nextTasks);
          setSettings((prev) => ({ ...prev, smiley_mood: 'sad' }));
        }
      })
      .catch(() => {});
  }, [isReady, todayStr, currentTimeStr]);

  const analytics = useMemo(
    () => computeDashboardAnalytics(workLogs, tracks, settings, nowClock, tasks),
    [workLogs, tracks, settings, nowClock, tasks]
  );

  const todayLeisureMinutes = Math.max(0, Number(settings.leisure_today_minutes || 0));
  const leisureCapMinutes = Math.max(5, Number(settings.leisure_cap_min || 45));

  const currentTimerTrack = useMemo(() => {
    const tid = activeTimer ? Number(activeTimer.track_id) : Number(selectedTimerTrackId);
    return (tid && trackMap[tid]) || tracks[0] || null;
  }, [activeTimer, selectedTimerTrackId, trackMap, tracks]);

  const parsedWidgetConfig = useMemo(() => {
    try {
      return JSON.parse(settings.widget_config_json || '{}');
    } catch {
      return {};
    }
  }, [settings.widget_config_json]);

  const parsedStickyStyle = useMemo(() => {
    try {
      return JSON.parse(settings.sticky_widget_style_json || '{}');
    } catch {
      return {};
    }
  }, [settings.sticky_widget_style_json]);

  // Sync Android Home-Screen Widgets ONLY on state transitions or 30s/60s clock changes (NEVER 1 Hz!)
  useEffect(() => {
    if (!isReady) return;
    const computedElapsed = activeTimer
      ? Math.max(0, Math.floor((Date.now() - Number(activeTimer.start_ts)) / 1000))
      : 0;
    syncWidgetSnapshot({
      activeTimer,
      activeTrack: currentTimerTrack,
      monthlyProgress: analytics.monthlyPrimaryProgress,
      activeWindowTasks,
      widgetFeedItems: buildWidgetActiveFeed(tasks, reminders, todayStr, currentTimeStr),
      todayLeisureMinutes,
      leisureCapMinutes,
      focusModeEnabled: settings.focus_mode_enabled === 'true',
      elapsedSeconds: computedElapsed,
      isDark: theme.isDark,
      accentColor: theme.accent,
      templateId: settings.widget_template_id || 'classic',
      widgetShape: settings.widget_shape || 'card_4x3',
      surfaceStyle: settings.widget_surface_style || 'minimal_ivory',
      widgetConfig: parsedWidgetConfig,
      streakDays: analytics.streakDays || 0,
      pinnedStickyNote: pickPinnedStickyNote(stickyNotes),
      growthData: computeSevenDayGrowthSeries(workLogs, tasks, nowClock),
      companionId: settings.companion_id || 'study_book',
      smileyMood: settings.smiley_mood || 'happy',
      primaryExam: exams[0] || null,
      bgPhotoUri: settings.widget_bg_photo_uri || '',
      bgOverlayMode: settings.widget_bg_overlay_mode || 'dark',
      bgOverlayOpacity: Number(settings.widget_bg_overlay_opacity || 0.52),
    });
  }, [
    isReady,
    activeTimer,
    currentTimerTrack,
    analytics.monthlyPrimaryProgress,
    analytics.streakDays,
    activeWindowTasks,
    tasks,
    reminders,
    exams,
    todayStr,
    currentTimeStr,
    todayLeisureMinutes,
    leisureCapMinutes,
    settings.focus_mode_enabled,
    settings.widget_template_id,
    settings.widget_shape,
    settings.widget_surface_style,
    settings.companion_id,
    settings.smiley_mood,
    settings.widget_bg_photo_uri,
    settings.widget_bg_overlay_mode,
    settings.widget_bg_overlay_opacity,
    parsedWidgetConfig,
    stickyNotes,
    theme.isDark,
    theme.accent,
  ]);

  useEffect(() => {
    if (!isReady) return;
    syncStickyNoteWidget(stickyNotes, theme, parsedStickyStyle);
  }, [isReady, stickyNotes, theme.isDark, parsedStickyStyle]);

  // Handle deep links from Home-Screen Widgets & Learning Nudge ("Start Now")
  const startSprintRef = useRef(null);
  useEffect(() => {
    if (!isReady) return undefined;
    const allowedRoutes = ['Home', 'Tasks', 'Calendar', 'Stats', 'Settings', 'Notes', 'StickyNotes', 'WidgetStudio', 'ThemeSettings'];
    const handleUrl = async (url) => {
      const raw = String(url || '').trim();
      if (!raw || raw.length > 256 || !/^amgfocusflow:\/\//i.test(raw)) return;
      const qMatch = raw.match(/^amgfocusflow:\/\/quick\/(menu|task|todo|reminder|sticky|voice|mic)(?:[/?#]|$)/i);
      if (qMatch) {
        const matched = qMatch[1].toLowerCase();
        if (matched === 'voice' || matched === 'mic') {
          setQuickAddMode('voice');
        } else {
          setQuickAddMode(matched === 'menu' || matched === 'task' ? 'todo' : matched);
        }
        return;
      }
      if (/^amgfocusflow:\/\/sticky-note\/new(?:[/?#]|$)/i.test(raw)) {
        setQuickAddMode('sticky');
        return;
      }
      if (/^amgfocusflow:\/\/tasks\/start(?:[/?#]|$)/i.test(raw)) {
        const idMatch = raw.match(/[?&]id=([0-9]{1,12})(?:&|$)/);
        let taskId = '';
        if (idMatch) {
          try {
            const decoded = decodeURIComponent(idMatch[1]);
            if (/^\d+$/.test(decoded)) taskId = decoded;
          } catch {
            taskId = '';
          }
        }
        if (taskId && typeof startSprintRef.current === 'function') {
          startSprintRef.current(taskId).catch(() => {});
        }
        return;
      }
      const screenMatch = raw.match(/^amgfocusflow:\/\/screen\/([A-Za-z]+)(?:[/?#]|$)/);
      if (screenMatch && allowedRoutes.includes(screenMatch[1])) {
        setPendingDeepLinkRoute(screenMatch[1]);
      }
    };
    Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (event) => {
      handleUrl(event?.url);
    });
    return () => {
      sub?.remove?.();
    };
  }, [isReady]);

  const consumePendingQuickSticky = useCallback(() => {
    setPendingQuickSticky(false);
  }, []);

  const consumePendingDeepLinkRoute = useCallback(() => {
    setPendingDeepLinkRoute(null);
  }, []);

  const openQuickAdd = useCallback((mode = 'todo') => {
    const allowed = ['todo', 'reminder', 'sticky', 'voice'];
    const safe = allowed.includes(mode) ? mode : 'todo';
    setQuickAddMode(safe);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setQuickAddMode(null);
  }, []);

  const syncMorningAlertNow = useCallback(
    async (requestIfNeeded = false, overrideSettings = null) => {
      return syncMorningPlanningAlert(overrideSettings || settings, { requestIfNeeded });
    },
    [settings]
  );

  // Auto-sync daily morning planning prompt (default 05:00 AM), night reflection (21:30), and routine alerts
  useEffect(() => {
    if (!isReady) return;
    syncMorningPlanningAlert(settings, { requestIfNeeded: false }).catch(() => {});
  }, [isReady, settings.morning_prompt_enabled, settings.morning_prompt_time]);

  useEffect(() => {
    if (!isReady) return;
    ensureNightReflectionCategory().catch(() => {});
    syncNightReflectionAlert(settings, { requestIfNeeded: false }).catch(() => {});
  }, [isReady, settings.night_reflection_enabled, settings.night_reflection_time]);

  useEffect(() => {
    if (!isReady) return;
    syncDailyRoutineAlerts(tasks, settings).catch(() => {});
  }, [isReady, tasks, settings.routine_alerts_enabled]);

  const safeSyncEveningAlert = useCallback(async (nextSettings, nextTasks, opts = {}) => {
    const incomplete = getIncompleteTasksForDate(nextTasks, formatDateYYYYMMDD(new Date()));
    return syncEveningIncompleteAlert(nextSettings, incomplete, opts);
  }, []);

  const saveSettingValue = useCallback(async (key, value) => {
    const strVal = String(value);
    // Optimistic synchronous UI update so theme, dock shapes & elements respond INSTANTLY
    setSettings((prev) => (prev[key] === strVal ? prev : { ...prev, [key]: strVal }));
    try {
      await setSetting(key, strVal);
    } catch {
      // ignore transient write error
    }
  }, []);

  const applyAppearanceSettings = useCallback(async (updates = {}) => {
    const entries = Object.entries(updates).map(([k, v]) => [k, String(v)]);
    if (entries.length === 0) return;
    // Optimistic synchronous state update (zero lag on rapid swipes / color wheel / long-press!)
    setSettings((prev) => {
      const next = { ...prev };
      entries.forEach(([k, v]) => {
        next[k] = v;
      });
      return next;
    });
    try {
      await Promise.all(entries.map(([k, v]) => setSetting(k, v)));
    } catch {
      // ignore transient write error
    }
  }, []);

  const cycleThemeMode = useCallback(async () => {
    const order = ['system', 'light', 'dark', 'amoled'];
    const idx = order.indexOf(themeModeSetting);
    const next = order[(idx + 1) % order.length];
    await saveSettingValue('theme_mode', next);
  }, [themeModeSetting, saveSettingValue]);

  const toggleTheme = useCallback(async () => {
    const next = theme.isDark ? 'light' : 'dark';
    await saveSettingValue('theme_mode', next);
  }, [theme.isDark, saveSettingValue]);

  const triggerCelebration = useCallback(
    ({ title, subtitle = '', mode = 'dance_peacock', companionId: cid = null, companionState = null, accent = null, duration = 1650 }) => {
      if (celebTimerRef.current) clearTimeout(celebTimerRef.current);
      setCelebration({
        id: Date.now(),
        visible: true,
        title,
        subtitle,
        mode,
        companionId: cid,
        companionState,
        accent,
      });
      celebTimerRef.current = setTimeout(() => {
        setCelebration(null);
      }, duration);
    },
    []
  );

  const completeSignIn = useCallback(
    async ({ name, phone, email = '', country = 'India', state = 'Tamil Nadu', accountType = 'PRIMARY' }) => {
      const cleanName = String(name || '').trim();
      const cleanPhone = String(phone || '').trim();
      const cleanEmail = String(email || '').trim();
      const cleanCountry = country || 'India';
      const cleanState = state || 'Tamil Nadu';
      const type = accountType === 'ADD_ON' ? 'ADD_ON' : 'PRIMARY';

      await Promise.all([
        setSetting('is_logged_in', 'true'),
        setSetting('user_name', cleanName),
        setSetting('user_phone', cleanPhone),
        setSetting('user_email', cleanEmail),
        setSetting('user_country', cleanCountry),
        setSetting('user_state', cleanState),
        setSetting('user_account_type', type),
        setSetting('has_completed_onboarding', '0'),
        setSetting('has_completed_tour', '0'),
        saveUserPhoneSecure(cleanPhone),
      ]);

      await registerOrUpdateCurrentUser({
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        country: cleanCountry,
        state: cleanState,
        accountType: type,
      });
      syncPendingUsersToSheet(true).catch(() => {});

      setSettings((prev) => ({
        ...prev,
        is_logged_in: 'true',
        user_name: cleanName,
        user_phone: cleanPhone,
        user_email: cleanEmail,
        user_country: cleanCountry,
        user_state: cleanState,
        user_account_type: type,
        has_completed_onboarding: '0',
        has_completed_tour: '0',
      }));

      triggerCelebration({
        title: `Welcome, ${cleanName}!`,
        subtitle: type === 'ADD_ON' ? 'Add-On Profile ready' : 'Let’s build your focus streak',
        mode: 'welcome',
        duration: 1400,
      });
    },
    [triggerCelebration]
  );

  const refreshQuote = useCallback(async () => {
    const q = await getActiveNonRepeatingQuote(new Date(), true);
    if (q) setActiveQuote(q);
  }, []);

  const addReminderItem = useCallback(async (payload) => {
    const id = await createReminder(payload);
    const notifId = await scheduleReminderNotification({ ...payload, id });
    if (notifId) {
      await updateReminderNotificationId(id, notifId);
    }
    const next = await getReminders();
    setReminders(next);
    return id;
  }, []);

  const toggleReminderDone = useCallback(async (id, nextDone) => {
    await updateReminderDone(id, nextDone);
    const next = await getReminders();
    setReminders(next);
  }, []);

  const removeReminderItem = useCallback(async (reminder) => {
    if (reminder?.notification_id) {
      await cancelReminderNotification(reminder.notification_id);
    }
    await deleteReminder(reminder.id);
    const next = await getReminders();
    setReminders(next);
  }, []);

  const addStickyNoteItem = useCallback(async (payload) => {
    await createStickyNote(payload);
    const next = await getStickyNotes();
    setStickyNotes(next);
  }, []);

  const editStickyNoteItem = useCallback(async (id, updates) => {
    await updateStickyNote(id, updates);
    const next = await getStickyNotes();
    setStickyNotes(next);
  }, []);

  const removeStickyNoteItem = useCallback(async (id) => {
    await deleteStickyNote(id);
    const next = await getStickyNotes();
    setStickyNotes(next);
    refreshAllPinnedWidgetsFromDb().catch(() => {});
  }, []);

  const addVoiceNotePage = useCallback(async (payload = {}) => {
    const newId = await createVoiceNote(payload);
    const next = await getVoiceNotes();
    setVoiceNotes(next);
    return newId;
  }, []);

  const editVoiceNotePage = useCallback(async (id, updates = {}) => {
    await updateVoiceNote(id, updates);
    const next = await getVoiceNotes();
    setVoiceNotes(next);
  }, []);

  const removeVoiceNotePage = useCallback(async (id) => {
    await deleteVoiceNote(id);
    const next = await getVoiceNotes();
    setVoiceNotes(next);
  }, []);

  const deleteMyAccount = useCallback(async () => {
    setTourVisible(false);
    const dev = getDeviceMetadata();
    const suffix =
      settings.user_account_type === 'ADD_ON'
        ? `-addon-${String(settings.user_name || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}`
        : '';
    await deleteRegisteredUser(`${dev.device_id}${suffix}`, 'OWNER').catch(() => {});
    await wipeAllLocalUserData();
    await loadAllFromDb();
  }, [settings.user_account_type, settings.user_name, loadAllFromDb]);

  const resumeExistingAccount = useCallback(async () => {
    await setSetting('is_logged_in', 'true');
    setSettings((prev) => ({ ...prev, is_logged_in: 'true' }));
  }, []);

  const DEFAULT_THEME_RESET = {
    theme_mode: 'system',
    color_theme: 'coral',
    custom_accent_hex: '#FF5A36',
    companion_id: 'study_book',
    home_card_style: 'neumorphic',
    home_border_glow: 'subtle',
    home_density: 'spacious',
    cockpit_mode: 'internship',
    home_dock_shape: 'squircle',
    home_dock_style: 'vibrant',
  };

  const logOut = useCallback(async () => {
    setTourVisible(false);
    const resetEntries = { is_logged_in: 'false', ...DEFAULT_THEME_RESET };
    setSettings((prev) => ({ ...prev, ...resetEntries }));
    await Promise.all(Object.entries(resetEntries).map(([k, v]) => setSetting(k, String(v))));
  }, []);

  const signUpNewAccount = useCallback(async () => {
    setTourVisible(false);
    const resetEntries = {
      is_logged_in: 'false',
      user_name: '',
      user_phone: '',
      user_email: '',
      has_completed_onboarding: '0',
      has_completed_tour: '0',
      ...DEFAULT_THEME_RESET,
    };
    setSettings((prev) => ({ ...prev, ...resetEntries }));
    await Promise.all(Object.entries(resetEntries).map(([k, v]) => setSetting(k, String(v))));
  }, []);

  const updateProfile = useCallback(
    async ({ name, phone, email = '', country = 'India', state = 'Tamil Nadu', roleSubtitle }) => {
      const cleanName = String(name || '').trim();
      const cleanPhone = String(phone || '').trim();
      const cleanEmail = String(email || '').trim();
      const cleanCountry = country || 'India';
      const cleanState = state || 'Tamil Nadu';
      const cleanRole =
        roleSubtitle !== undefined ? String(roleSubtitle || '').trim() : undefined;

      const ops = [
        setSetting('user_name', cleanName),
        setSetting('user_phone', cleanPhone),
        setSetting('user_email', cleanEmail),
        setSetting('user_country', cleanCountry),
        setSetting('user_state', cleanState),
        saveUserPhoneSecure(cleanPhone),
      ];
      if (cleanRole !== undefined) {
        ops.push(setSetting('user_role_subtitle', cleanRole));
      }
      await Promise.all(ops);

      await registerOrUpdateCurrentUser({
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        country: cleanCountry,
        state: cleanState,
      });
      syncPendingUsersToSheet(true).catch(() => {});

      setSettings((prev) => ({
        ...prev,
        user_name: cleanName,
        user_phone: cleanPhone,
        user_email: cleanEmail,
        user_country: cleanCountry,
        user_state: cleanState,
        ...(cleanRole !== undefined ? { user_role_subtitle: cleanRole } : {}),
      }));
    },
    []
  );

  const updateSmartReminder = useCallback(
    async (partial = {}) => {
      const nextEnabled =
        partial.enabled !== undefined
          ? Boolean(partial.enabled)
          : settings.smart_reminder_enabled === 'true';
      const nextTargetTime =
        partial.targetTime !== undefined
          ? String(partial.targetTime).trim()
          : settings.smart_reminder_target_time || '18:00';
      const nextLeadMinutes =
        partial.leadMinutes !== undefined
          ? Math.max(5, Math.min(180, Number(partial.leadMinutes) || 30))
          : Math.max(5, Number(settings.smart_reminder_lead_minutes || 30));
      const nextLabel =
        partial.label !== undefined
          ? String(partial.label || 'Daily Wrap-Up').trim() || 'Daily Wrap-Up'
          : settings.smart_reminder_label || 'Daily Wrap-Up';

      let prevIds = [];
      try {
        prevIds = JSON.parse(settings.smart_reminder_notif_ids || '[]');
      } catch {
        prevIds = [];
      }

      const sched = await scheduleSmartPreAlerts({
        enabled: nextEnabled,
        targetTime: nextTargetTime,
        leadMinutes: nextLeadMinutes,
        label: nextLabel,
        previousIds: prevIds,
      });

      const idsJson = JSON.stringify(sched.ids || []);
      await Promise.all([
        setSetting('smart_reminder_enabled', nextEnabled ? 'true' : 'false'),
        setSetting('smart_reminder_target_time', nextTargetTime),
        setSetting('smart_reminder_lead_minutes', String(nextLeadMinutes)),
        setSetting('smart_reminder_label', nextLabel),
        setSetting('smart_reminder_notif_ids', idsJson),
      ]);

      setSettings((prev) => ({
        ...prev,
        smart_reminder_enabled: nextEnabled ? 'true' : 'false',
        smart_reminder_target_time: nextTargetTime,
        smart_reminder_lead_minutes: String(nextLeadMinutes),
        smart_reminder_label: nextLabel,
        smart_reminder_notif_ids: idsJson,
      }));
      return sched;
    },
    [
      settings.smart_reminder_enabled,
      settings.smart_reminder_target_time,
      settings.smart_reminder_lead_minutes,
      settings.smart_reminder_label,
      settings.smart_reminder_notif_ids,
    ]
  );

  const snoozeSmartReminder = useCallback(
    async (deltaMinutes = 15) => {
      const currentTarget = settings.smart_reminder_target_time || '18:00';
      const nextTarget = addMinutesToHHMM(currentTarget, deltaMinutes);
      return updateSmartReminder({
        enabled: true,
        targetTime: nextTarget,
      });
    },
    [settings.smart_reminder_target_time, updateSmartReminder]
  );

  /* ==================== PER-APP CUSTOM TIMERS & LEARNING NUDGES ==================== */
  const saveAppTimerRule = useCallback(async (rule) => {
    await upsertAppTimer(rule);
    const next = await getAppTimers();
    setAppTimers(next);
  }, []);

  const toggleAppTimerRule = useCallback(async (packageName, isEnabled) => {
    await toggleAppTimer(packageName, isEnabled);
    const next = await getAppTimers();
    setAppTimers(next);
  }, []);

  const removeAppTimerRule = useCallback(async (packageName) => {
    await deleteAppTimer(packageName);
    const next = await getAppTimers();
    setAppTimers(next);
  }, []);

  const snoozeAppTimerNudge = useCallback(async (packageName) => {
    if (!packageName) return;
    await updateAppTimerLastNudged(packageName, Date.now());
    const next = await getAppTimers();
    setAppTimers(next);
  }, []);

  const startTaskFocusSprint = useCallback(
    async (taskId) => {
      const targetTask =
        (taskId ? tasks.find((t) => String(t.id) === String(taskId)) : null) ||
        activeWindowTasks[0] ||
        tasks.find((t) => Number(t.is_completed) === 0 && t.scheduled_date <= todayStr) ||
        tasks.find((t) => Number(t.is_completed) === 0) ||
        null;

      let targetTrackId = targetTask?.track_id || tracks[0]?.id || null;
      if (!targetTrackId) {
        try {
          const createdId = await createTrack({
            name: 'General',
            color_hex: theme.accent || '#FF5A36',
            icon_name: 'rocket-outline',
            goal_type: 'GOAL',
            target_minutes: 600,
            period: 'WEEKLY',
          });
          const nextTracks = await getTracks(false);
          setTracks(nextTracks);
          targetTrackId = createdId || nextTracks[0]?.id || null;
        } catch {
          targetTrackId = null;
        }
      }
      if (!targetTrackId) {
        setPendingDeepLinkRoute('Home');
        return false;
      }

      if (activeTimer) {
        await stopTimer(activeTimer.id, activeTimer.note || '');
      }
      const nextTimer = await startTimer(targetTrackId, targetTask?.title || '');
      const nextLogs = await getAllWorkLogs();
      setWorkLogs(nextLogs);
      setActiveTimer(nextTimer);
      setSelectedTimerTrackId(Number(targetTrackId));
      setSelectedTimerTaskId(targetTask ? Number(targetTask.id) : null);
      setElapsedSeconds(0);
      setPendingDeepLinkRoute('Home');
      return true;
    },
    [tasks, activeWindowTasks, todayStr, tracks, theme.accent, activeTimer]
  );

  useEffect(() => {
    startSprintRef.current = startTaskFocusSprint;
  }, [startTaskFocusSprint]);

  const topLeftoverTask = useMemo(() => {
    return (
      activeWindowTasks[0] ||
      tasks.find((t) => Number(t.is_completed) === 0 && t.scheduled_date <= todayStr) ||
      tasks.find((t) => Number(t.is_completed) === 0) ||
      null
    );
  }, [activeWindowTasks, tasks, todayStr]);

  // Keep Kotlin background App Limit Watcher synced with enabled SQLite rules & top leftover task
  const watcherStartedRef = useRef(false);
  useEffect(() => {
    if (!isReady) return;
    ensureLearningNudgeChannel().catch(() => {});
    ensureLearningNudgeCategory().catch(() => {});

    const enabledRules = appTimers
      .filter((t) => Number(t.is_enabled) === 1)
      .map((t) => ({
        packageName: String(t.package_name),
        appName: String(t.app_name),
        limitMinutes: Math.max(1, Number(t.limit_minutes) || 5),
        cooldownMinutes: Math.max(1, Number(t.cooldown_minutes) || 10),
        lastNudgedAt: Number(t.last_nudged_at) || 0,
      }));

    if (enabledRules.length === 0) {
      if (watcherStartedRef.current) {
        watcherStartedRef.current = false;
        stopAppLimitWatcher().catch(() => {});
      }
      return;
    }

    const payload = {
      rules: enabledRules,
      topTaskId: topLeftoverTask?.id != null ? String(topLeftoverTask.id) : '',
      topTaskTitle: String(topLeftoverTask?.title || ''),
      focusModeActive:
        settings.strict_focus_lock_active === '1'
          ? false
          : settings.focus_mode_enabled === 'true' && Boolean(activeTimer),
    };

    if (!watcherStartedRef.current) {
      watcherStartedRef.current = true;
      startAppLimitWatcher(payload).catch(() => {});
    } else {
      updateWatcherContext(payload).catch(() => {});
    }
  }, [isReady, appTimers, topLeftoverTask, settings.focus_mode_enabled, activeTimer]);

  // Sync native nudge timestamps back to SQLite whenever returning to foreground
  useEffect(() => {
    if (!isReady) return undefined;
    const sub = AppState.addEventListener('change', async (nextState) => {
      if (nextState !== 'active') return;
      try {
        const tsMap = await getNativeNudgeTimestamps();
        const entries = Object.entries(tsMap || {});
        if (entries.length > 0) {
          await Promise.all(
            entries.map(([pkg, ts]) => updateAppTimerLastNudged(pkg, Number(ts) || 0))
          );
          const refreshed = await getAppTimers();
          if (mountedRef.current) setAppTimers(refreshed);
        }
      } catch {
        // non-fatal
      }
    });
    return () => sub?.remove?.();
  }, [isReady]);

  // Notification action listener (Snooze +15m, Learning Nudge Start Now / +5 min)
  const snoozeRef = useRef(snoozeSmartReminder);
  const snoozeAppNudgeRef = useRef(snoozeAppTimerNudge);
  useEffect(() => {
    snoozeRef.current = snoozeSmartReminder;
    snoozeAppNudgeRef.current = snoozeAppTimerNudge;
  }, [snoozeSmartReminder, snoozeAppTimerNudge]);
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const actionId = response?.actionIdentifier;
      const data = response?.notification?.request?.content?.data || {};
      if (actionId === SMART_SNOOZE_ACTION_ID) {
        snoozeRef.current(15).catch(() => {});
      } else if (actionId === LEARNING_NUDGE_START_ACTION) {
        startSprintRef.current?.(data?.taskId)?.catch?.(() => {});
      } else if (actionId === LEARNING_NUDGE_SNOOZE_ACTION) {
        snoozeAppNudgeRef.current?.(data?.packageName)?.catch?.(() => {});
      } else if (
        actionId === REFLECT_STRONG_ACTION ||
        actionId === REFLECT_OKAY_ACTION ||
        actionId === REFLECT_DISTRACTED_ACTION
      ) {
        const rating =
          actionId === REFLECT_STRONG_ACTION
            ? 'STRONG'
            : actionId === REFLECT_OKAY_ACTION
              ? 'OKAY'
              : 'DISTRACTED';
        upsertDailyReflection(formatDateYYYYMMDD(new Date()), rating)
          .then(() => getRecentReflections(30))
          .then((rows) => {
            if (mountedRef.current) setReflections(rows);
          })
          .catch(() => {});
      } else if (
        data?.type === 'morning_plan' ||
        data?.deepLink === 'amgfocusflow://quick/menu' ||
        data?.deepLink === 'amgfocusflow://quick/todo'
      ) {
        Linking.openURL('amgfocusflow://quick/menu').catch(() => {
          setQuickAddMode('todo');
        });
      }
    });
    return () => sub?.remove?.();
  }, []);

  // Offline-first background cloud sync listener (no-op in LOCAL_ONLY mode)
  useEffect(() => {
    if (!isReady) return undefined;
    return startAutoSyncListener(() => {
      // Quietly synced identity metadata only; never touches personal tasks/notes
    });
  }, [isReady]);

  const completeTour = useCallback(async () => {
    setTourVisible(false);
    const nextCount = Math.min(2, Number(settings.tour_shown_count || 0) + 1);
    await Promise.all([
      saveSettingValue('tour_shown_count', String(nextCount)),
      saveSettingValue('has_completed_tour', '1'),
    ]);
  }, [settings.tour_shown_count, saveSettingValue]);

  const replayTour = useCallback(() => {
    setTourVisible(true);
  }, []);

  const openDeveloperLogin = useCallback(() => {
    setDevLoginVisible(true);
  }, []);

  const closeDeveloperLogin = useCallback(() => {
    setDevLoginVisible(false);
  }, []);

  const enterDeveloperMode = useCallback((session) => {
    setDevLoginVisible(false);
    setDevSession(session);
  }, []);

  const exitDeveloperMode = useCallback(() => {
    setDevSession(null);
  }, []);

  const toggleBooleanSetting = useCallback(
    async (key) => {
      const next = settings[key] === 'true' ? 'false' : 'true';
      await saveSettingValue(key, next);
      if (key === 'incomplete_alert_on') {
        const nextSettings = { ...settings, [key]: next };
        await safeSyncEveningAlert(nextSettings, tasks, { requestIfNeeded: false });
      }
      return next === 'true';
    },
    [settings, saveSettingValue, safeSyncEveningAlert, tasks]
  );

  const switchPreset = useCallback(async (presetId) => {
    await setActivePreset(presetId);
    const nextPresets = await getPresets();
    setPresets(nextPresets);
  }, []);

  const toggleTimer = useCallback(
    async (note = '') => {
      if (activeTimer) {
        const stopped = await stopTimer(activeTimer.id, note);
        setActiveTimer(null);
        setElapsedSeconds(0);
        const nextLogs = await getAllWorkLogs();
        setWorkLogs(nextLogs);
        return {
          running: false,
          stoppedLogId: stopped?.id || activeTimer.id,
          durationMinutes: stopped?.duration_minutes || 1,
        };
      }

      if (tracks.length === 0) {
        return { running: false, needsTrack: true };
      }

      const targetTrackId =
        selectedTimerTrackId ||
        Number(settings.widget_primary_track || 0) ||
        tracks[0].id;
      const started = await startTimer(targetTrackId, note);
      setActiveTimer(started);
      setSelectedTimerTrackId(Number(targetTrackId));
      const nextLogs = await getAllWorkLogs();
      setWorkLogs(nextLogs);
      return { running: true };
    },
    [activeTimer, selectedTimerTrackId, settings.widget_primary_track, tracks]
  );

  const saveSprintRecallNote = useCallback(async (logId, noteText) => {
    if (!logId || !String(noteText || '').trim()) return;
    await updateWorkLogNote(logId, noteText);
    const nextLogs = await getAllWorkLogs();
    setWorkLogs(nextLogs);
  }, []);

  const waterGlasses = Math.max(0, Number(settings.water_today_glasses || 0));
  const waterGoalGlasses = Math.max(1, Number(settings.water_goal_glasses || 8));

  const addWaterGlass = useCallback(
    async (delta = 1) => {
      const today = formatDateYYYYMMDD(new Date());
      const current = settings.water_today_date === today ? Number(settings.water_today_glasses || 0) : 0;
      const next = Math.max(0, Math.min(24, current + Number(delta)));
      await Promise.all([
        setSetting('water_today_date', today),
        setSetting('water_today_glasses', String(next)),
      ]);
      setSettings((prev) => ({
        ...prev,
        water_today_date: today,
        water_today_glasses: String(next),
      }));
      if (delta > 0 && next === waterGoalGlasses) {
        triggerCelebration({
          title: 'Hydration Target Hit!',
          subtitle: `${waterGoalGlasses}/${waterGoalGlasses} glasses — optimal brain focus`,
          mode: 'thumbs_up',
          duration: 1650,
        });
      }
      return next;
    },
    [settings.water_today_date, settings.water_today_glasses, waterGoalGlasses, triggerCelebration]
  );

  const addBrainDumpItem = useCallback(async (text) => {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const id = await addBrainDump(clean);
    const next = await getBrainDumps();
    setBrainDumps(next);
    return id;
  }, []);

  const removeBrainDumpItem = useCallback(async (id) => {
    await deleteBrainDump(id);
    const next = await getBrainDumps();
    setBrainDumps(next);
  }, []);

  const toggleTaskMitItem = useCallback(
    async (taskId) => {
      const target = tasks.find((t) => Number(t.id) === Number(taskId));
      if (!target) return { ok: false };
      const turningOn = Number(target.is_mit) !== 1;
      if (turningOn) {
        const todayMitCount = tasks.filter(
          (t) =>
            Number(t.is_mit) === 1 &&
            Number(t.is_completed) === 0 &&
            (t.task_type === 'ROUTINE' || t.scheduled_date === todayStr)
        ).length;
        if (todayMitCount >= 3) {
          return { ok: false, reason: 'MAX_3_MIT' };
        }
      }
      await toggleTaskMit(taskId, turningOn);
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      return { ok: true, isMit: turningOn };
    },
    [tasks, todayStr]
  );

  const selectTimerTrack = useCallback(
    async (trackId) => {
      setSelectedTimerTrackId(Number(trackId));
      if (activeTimer && Number(activeTimer.track_id) !== Number(trackId)) {
        await stopTimer(activeTimer.id, activeTimer.note || '');
        const started = await startTimer(trackId, '');
        setActiveTimer(started);
        const nextLogs = await getAllWorkLogs();
        setWorkLogs(nextLogs);
      }
    },
    [activeTimer]
  );

  const updateLeisureMinutes = useCallback(
    async (minutes) => {
      const clamped = Math.max(0, Math.min(leisureCapMinutes * 2, Math.round(Number(minutes) || 0)));
      const today = formatDateYYYYMMDD(new Date());
      await setSetting('leisure_today_date', today);
      await setSetting('leisure_today_minutes', String(clamped));
      setSettings((prev) => ({
        ...prev,
        leisure_today_date: today,
        leisure_today_minutes: String(clamped),
      }));
    },
    [leisureCapMinutes]
  );

  const saveTask = useCallback(
    async (payload, editingId = null) => {
      let savedId = editingId;
      if (editingId) {
        await updateTask(editingId, payload);
      } else {
        savedId = await createTask(payload);
        await scheduleTaskWindowReminder({ ...payload, id: savedId }, settings);
      }
      if (payload?.task_type === 'ROUTINE') {
        await scheduleSingleRoutineStartNotification({ ...payload, id: savedId }, settings);
      }
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      await syncDailyRoutineAlerts(nextTasks, settings);
      setNowClock(new Date());
      await safeSyncEveningAlert(settings, nextTasks, { requestIfNeeded: false });
      return savedId;
    },
    [settings, safeSyncEveningAlert]
  );

  const completeTaskById = useCallback(
    async (id) => {
      await completeTask(id);
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      setSettings((prev) => ({ ...prev, smiley_mood: 'heart' }));
      triggerCelebration({
        title: 'Task Completed!',
        subtitle: 'Dancing peacock unlocked — keep rolling!',
        mode: 'dance_peacock',
        duration: 1650,
      });
      await safeSyncEveningAlert(settings, nextTasks, { requestIfNeeded: false });
    },
    [settings, safeSyncEveningAlert, triggerCelebration]
  );

  const uncompleteTaskById = useCallback(
    async (id) => {
      await uncompleteTask(id);
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      await safeSyncEveningAlert(settings, nextTasks, { requestIfNeeded: false });
    },
    [settings, safeSyncEveningAlert]
  );

  const markTaskAttendanceStatus = useCallback(
    async (id, status) => {
      await markTaskAttendance(id, status);
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      if (status === 'COMPLETED') {
        setSettings((prev) => ({ ...prev, smiley_mood: 'heart' }));
        triggerCelebration({
          title: 'Nailed It!',
          subtitle: 'Attendance logged accurately',
          mode: 'heart_eyes',
          duration: 1550,
        });
      } else if (status === 'ABSENT') {
        setSettings((prev) => ({ ...prev, smiley_mood: 'sad' }));
      }
      await safeSyncEveningAlert(settings, nextTasks, { requestIfNeeded: false });
    },
    [settings, safeSyncEveningAlert, triggerCelebration]
  );

  const createRoutineFromTasks = useCallback(
    async (taskIds, routineName) => {
      const count = await combineTasksIntoRoutine(taskIds, routineName);
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      await syncDailyRoutineAlerts(nextTasks, settings);
      return count;
    },
    [settings]
  );

  const stopRoutine = useCallback(async (routineName) => {
    await stopRoutineByName(routineName);
    const nextTasks = await getAllTasks();
    setTasks(nextTasks);
  }, []);

  const applyScheduleMode = useCallback(
    async ({ mode = 'NORMAL', durationDays = 7, subjects = [] }) => {
      await setSetting('schedule_mode', mode);
      await setSetting(
        'schedule_mode_meta_json',
        JSON.stringify({ durationDays, subjects })
      );
      setSettings((prev) => ({
        ...prev,
        schedule_mode: mode,
        schedule_mode_meta_json: JSON.stringify({ durationDays, subjects }),
      }));

      if (mode !== 'NORMAL' && Array.isArray(subjects) && subjects.length > 0) {
        let trackId = tracks[0]?.id;
        if (!trackId) {
          trackId = await createTrack({
            name: mode === 'EXAM' ? 'Exam Prep' : 'Preparation',
            color_hex: theme.accent || '#FF5A36',
            icon_name: 'book-outline',
            goal_type: 'GOAL',
            target_minutes: 600,
            period: 'WEEKLY',
          });
          const nextTracks = await getTracks(false);
          setTracks(nextTracks);
        }
        const today = new Date();
        const end = new Date(today.getTime() + Math.max(0, durationDays - 1) * 86400000);
        const startStr = formatDateYYYYMMDD(today);
        const endStr = formatDateYYYYMMDD(end);
        const startHour = 9;
        for (let i = 0; i < Math.min(6, subjects.length); i += 1) {
          const fromH = String(startHour + i * 2).padStart(2, '0');
          const toH = String(Math.min(22, startHour + i * 2 + 1)).padStart(2, '0');
          await createTask({
            track_id: trackId,
            title: `${mode === 'EXAM' ? 'Exam Study' : 'Prep'}: ${subjects[i]}`,
            scheduled_date: startStr,
            end_date: endStr,
            from_time: `${fromH}:00`,
            to_time: `${toH}:30`,
            visible_from_time: `${fromH}:00`,
            due_time: `${toH}:30`,
            pre_alert_minutes: 15,
            task_type: 'NORMAL',
          });
        }
        const nextTasks = await getAllTasks();
        setTasks(nextTasks);
      }
    },
    [tracks, theme.accent]
  );

  const updateDistractionAppMinutes = useCallback(
    async (appName, deltaMin) => {
      const apps = parseDistractionApps(settings.distraction_apps_json);
      const updated = apps.map((app) =>
        app.name === appName
          ? { ...app, minutes: Math.max(0, app.minutes + deltaMin) }
          : app
      );
      const json = JSON.stringify(updated);
      await setSetting('distraction_apps_json', json);
      setSettings((prev) => ({ ...prev, distraction_apps_json: json }));
    },
    [settings.distraction_apps_json]
  );

  const removeTask = useCallback(
    async (id) => {
      await deleteTask(id);
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      await safeSyncEveningAlert(settings, nextTasks, { requestIfNeeded: false });
    },
    [settings, safeSyncEveningAlert]
  );

  const importBulkTasks = useCallback(
    async (taskList) => {
      const count = await bulkInsertTasks(taskList);
      const nextTasks = await getAllTasks();
      setTasks(nextTasks);
      setNowClock(new Date());
      await safeSyncEveningAlert(settings, nextTasks, { requestIfNeeded: false });
      return count;
    },
    [settings, safeSyncEveningAlert]
  );

  const logManualWork = useCallback(async (payload) => {
    const id = await addManualWorkLog(payload);
    const nextLogs = await getAllWorkLogs();
    setWorkLogs(nextLogs);
    return id;
  }, []);

  const removeWorkLog = useCallback(async (id) => {
    await deleteWorkLog(id);
    const nextLogs = await getAllWorkLogs();
    setWorkLogs(nextLogs);
    const nextTimer = await getActiveTimer();
    setActiveTimer(nextTimer || null);
  }, []);

  const saveTrack = useCallback(
    async (payload, editingId = null) => {
      let resultId = editingId;
      if (editingId) {
        await updateTrack(editingId, payload);
      } else {
        const newId = await createTrack(payload);
        resultId = newId;
        if (!settings.widget_primary_track && payload.goal_type === 'GOAL') {
          await saveSettingValue('widget_primary_track', String(newId));
        }
        if (!selectedTimerTrackId) {
          setSelectedTimerTrackId(Number(newId));
        }
      }
      const nextTracks = await getTracks(false);
      setTracks(nextTracks);
      return resultId;
    },
    [settings.widget_primary_track, saveSettingValue, selectedTimerTrackId]
  );

  const removeTrack = useCallback(
    async (id) => {
      await deleteTrack(id);
      await loadAllFromDb();
    },
    [loadAllFromDb]
  );

  const savePreset = useCallback(async (name, editingId = null) => {
    if (editingId) {
      await updatePreset(editingId, name);
    } else {
      await createPreset(name);
    }
    const nextPresets = await getPresets();
    setPresets(nextPresets);
  }, []);

  const removePreset = useCallback(async (id) => {
    await deletePreset(id);
    const nextPresets = await getPresets();
    setPresets(nextPresets);
  }, []);

  const getWorkspaceBackup = useCallback(async () => exportFullWorkspace(), []);

  const restoreWorkspace = useCallback(
    async (payload) => {
      await restoreFullWorkspace(payload);
      await loadAllFromDb();
    },
    [loadAllFromDb]
  );

  const syncEveningAlertNow = useCallback(
    async (requestIfNeeded = true, overrideSettings = null) => {
      const target = overrideSettings || settings;
      return safeSyncEveningAlert(target, tasks, { requestIfNeeded });
    },
    [settings, tasks, safeSyncEveningAlert]
  );

  const syncNightAlertNow = useCallback(
    async (requestIfNeeded = true, overrideSettings = null) => {
      return syncNightReflectionAlert(overrideSettings || settings, { requestIfNeeded });
    },
    [settings]
  );

  const addExamItem = useCallback(async ({ title, exam_date, initialTopics = [] }) => {
    const id = await createExam({ title, exam_date, initialTopics });
    const next = await getExamsWithTopics();
    setExams(next);
    return id;
  }, []);

  const removeExamItem = useCallback(async (examId) => {
    const target = exams.find((e) => Number(e.id) === Number(examId));
    if (target?.topics) {
      await Promise.all(
        target.topics.map((tp) => cancelSpacedRevisionNotifications(tp.id))
      );
    }
    await deleteExam(examId);
    const next = await getExamsWithTopics();
    setExams(next);
  }, [exams]);

  const addExamTopicItem = useCallback(async (examId, title) => {
    const id = await addExamTopic(examId, title);
    const next = await getExamsWithTopics();
    setExams(next);
    return id;
  }, []);

  const toggleExamTopicItem = useCallback(
    async (topicId, nextCompleted) => {
      const { topic, exam } = await toggleExamTopicCompleted(topicId, nextCompleted);
      const next = await getExamsWithTopics();
      setExams(next);
      if (nextCompleted && topic) {
        await scheduleSpacedRevisionNotifications({
          topicId: topic.id,
          topicTitle: topic.title,
          examTitle: exam?.title || 'Exam',
          examDate: exam?.exam_date || '',
        });
        triggerCelebration({
          title: 'Topic Mastered!',
          subtitle: '1-3-7 Spaced Revision alerts scheduled',
          mode: 'milestone',
          duration: 1850,
        });
      } else if (topic) {
        await cancelSpacedRevisionNotifications(topic.id);
      }
    },
    [triggerCelebration]
  );

  const removeExamTopicItem = useCallback(async (topicId) => {
    await cancelSpacedRevisionNotifications(topicId);
    await deleteExamTopic(topicId);
    const next = await getExamsWithTopics();
    setExams(next);
  }, []);

  const saveDailyReflection = useCallback(
    async (moodRating, dateStr = null) => {
      const d = dateStr || formatDateYYYYMMDD(new Date());
      await upsertDailyReflection(d, moodRating);
      const next = await getRecentReflections(30);
      setReflections(next);
      triggerCelebration({
        title: moodRating === 'DISTRACTED' ? 'Quick Reset!' : 'Reflection Logged!',
        subtitle:
          moodRating === 'STRONG'
            ? 'Strong day recorded — unstoppable!'
            : moodRating === 'OKAY'
              ? 'Steady progress logged — keep going!'
              : 'Think & bounce back stronger tomorrow',
        mode: moodRating === 'DISTRACTED' ? 'thinking_peacock' : 'hearts_burst',
        duration: 1650,
      });
    },
    [triggerCelebration]
  );

  const setStrictFocusLock = useCallback(async (enable) => {
    if (enable) {
      await activateStrictFocusLockInDb();
      setSettings((prev) => ({ ...prev, strict_focus_lock_active: '1' }));
    } else {
      await restoreStrictFocusLockInDb();
      setSettings((prev) => ({ ...prev, strict_focus_lock_active: '0' }));
    }
    const nextTimers = await getAppTimers();
    setAppTimers(nextTimers);
  }, []);

  const value = {
    isReady,
    bootError,
    retryBoot: boot,
    hasProfile,
    hasSeenWelcome,
    completeWelcome,
    hasCompletedOnboarding,
    completeOnboarding,
    needsSignIn,
    tourVisible,
    devLoginVisible,
    openDeveloperLogin,
    closeDeveloperLogin,
    devSession,
    enterDeveloperMode,
    exitDeveloperMode,
    devRevealKey: String(settings.dev_reveal_key || '995239').trim() || '995239',
    devPuzzleCode: String(settings.dev_puzzle_code || '5577').trim() || '5577',
    devInitialTriggerStep: Number(settings.dev_initial_trigger_step || 1),
    celebration,
    triggerCelebration,
    completeSignIn,
    resumeExistingAccount,
    logOut,
    signUpNewAccount,
    updateProfile,
    completeTour,
    replayTour,
    registerTourTarget,
    measureTourTarget,
    theme,
    themeModeSetting,
    effectiveBaseMode,
    themeModeLabel,
    systemColorScheme,
    cycleThemeMode,
    toggleTheme,
    applyAppearanceSettings,
    tracks,
    trackMap,
    presets,
    activePreset,
    tasks,
    activeWindowTasks,
    workLogs,
    settings,
    activeTimer,
    currentTimerTrack,
    todayLeisureMinutes,
    leisureCapMinutes,
    analytics,
    nowClock,
    todayStr,
    currentTimeStr,
    refreshAll: loadAllFromDb,
    reminders,
    addReminderItem,
    toggleReminderDone,
    removeReminderItem,
    stickyNotes,
    appTimers,
    topLeftoverTask,
    saveAppTimerRule,
    toggleAppTimerRule,
    removeAppTimerRule,
    snoozeAppTimerNudge,
    startTaskFocusSprint,
    pendingQuickSticky,
    consumePendingQuickSticky,
    pendingDeepLinkRoute,
    consumePendingDeepLinkRoute,
    quickAddMode,
    openQuickAdd,
    closeQuickAdd,
    syncMorningAlertNow,
    addStickyNoteItem,
    editStickyNoteItem,
    removeStickyNoteItem,
    voiceNotes,
    addVoiceNotePage,
    editVoiceNotePage,
    removeVoiceNotePage,
    activeQuote,
    refreshQuote,
    selectedTimerTaskId,
    setSelectedTimerTaskId,
    deleteMyAccount,
    saveSettingValue,
    toggleBooleanSetting,
    updateSmartReminder,
    snoozeSmartReminder,
    switchPreset,
    toggleTimer,
    selectTimerTrack,
    updateLeisureMinutes,
    saveTask,
    completeTaskById,
    uncompleteTaskById,
    markTaskAttendanceStatus,
    createRoutineFromTasks,
    stopRoutine,
    applyScheduleMode,
    updateDistractionAppMinutes,
    dailyTimeSplit,
    pendingCheckTasks,
    activeRoutines,
    removeTask,
    importBulkTasks,
    logManualWork,
    removeWorkLog,
    saveTrack,
    removeTrack,
    savePreset,
    removePreset,
    getWorkspaceBackup,
    restoreWorkspace,
    syncEveningAlertNow,
    syncNightAlertNow,
    exams,
    addExamItem,
    removeExamItem,
    addExamTopicItem,
    toggleExamTopicItem,
    removeExamTopicItem,
    reflections,
    saveDailyReflection,
    strictFocusLockActive: settings.strict_focus_lock_active === '1',
    setStrictFocusLock,
    waterGlasses,
    waterGoalGlasses,
    addWaterGlass,
    brainDumps,
    addBrainDumpItem,
    removeBrainDumpItem,
    toggleTaskMitItem,
    saveSprintRecallNote,
    cockpitMode: settings.cockpit_mode || 'internship',
    audienceMode: resolveAudienceMode(settings),
    companionId: settings.companion_id || 'study_book',
  };

  return (
    <AppContext.Provider value={value}>
      <TimerTickContext.Provider value={elapsedSeconds}>
        {children}
      </TimerTickContext.Provider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider.');
  }
  return ctx;
}
