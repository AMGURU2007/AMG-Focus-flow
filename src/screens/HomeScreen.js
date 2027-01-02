import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogoIcon from '../components/AppLogoIcon';
import AppTimersModal from '../components/AppTimersModal';
import ColorWheelPicker from '../components/ColorWheelPicker';
import CompanionMascot from '../components/CompanionMascot';
import FocusToolsModal from '../components/FocusToolsModal';
import HomeQuickIconDock from '../components/HomeQuickIconDock';
import ModeBadge from '../components/ModeBadge';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import RegionalCalendarPopupModal from '../components/RegionalCalendarPopupModal';
import ReminderFormModal from '../components/ReminderFormModal';
import RollInView from '../components/RollInView';
import ScheduleModeModal from '../components/ScheduleModeModal';
import SmartReminderTimerCard from '../components/SmartReminderTimerCard';
import SmartStarterStrip, { SMART_TASK_STARTERS } from '../components/SmartStarterStrip';
import StickyNotesBoard from '../components/StickyNotesBoard';
import TaskFormModal from '../components/TaskFormModal';
import { useApp, useTimerSeconds } from '../context/AppContext';
import {
  computeDistractionImpact,
  getTodayAppUsage,
  hasNativeUsageStats,
  hasUsageAccess,
  openAndroidUsageAccessSettings,
  parseDistractionApps,
} from '../services/usageStatsService';
import {
  addMinutesToHHMM,
  formatDurationHMS,
  formatHeaderDate,
  formatTime12h,
  formatTimeHHMM,
  getDynamicGreeting,
} from '../services/taskWindowEngine';
import { computeThirtyDayHabitHeatmap } from '../services/widgetBlocksService';
import ModeSwitcher from '../features/audienceMode/ModeSwitcher';
import ScheduleScanSheet from '../features/scheduleImport/ScheduleScanSheet';
import {
  getAudienceModeLabels,
  resolveAudienceMode,
} from '../features/audienceMode/audienceMode';
import {
  BASE_SURFACE_MODES,
  CARD_STYLES,
  COCKPIT_MODES,
  COLOR_THEMES,
  COMPANION_OPTIONS,
  hexToRgba,
  normalizeColorThemeKey,
} from '../theme/tokens';
import { getDailyWish } from '../utils/wishesEngine';

/**
 * Isolated 1-second timer readout component: ONLY this tiny `<Text>` node re-renders
 * when `elapsedSeconds` ticks — preventing full HomeScreen & chart re-renders.
 */
const LiveTimerDigits = React.memo(function LiveTimerDigits({ color }) {
  const elapsedSeconds = useTimerSeconds();
  return (
    <Text style={[styles.timerDigits, { color }]}>
      {formatDurationHMS(elapsedSeconds)}
    </Text>
  );
});

export default function HomeScreen({ navigation }) {
  const {
    theme,
    themeModeSetting,
    effectiveBaseMode,
    cockpitMode,
    companionId,
    settings,
    tracks,
    trackMap,
    tasks,
    workLogs,
    exams,
    reflections,
    saveDailyReflection,
    activeTimer,
    currentTimerTrack,
    analytics,
    activeWindowTasks,
    reminders,
    addReminderItem,
    toggleReminderDone,
    dailyTimeSplit,
    applyScheduleMode,
    updateDistractionAppMinutes,
    stickyNotes,
    appTimers,
    pendingQuickSticky,
    consumePendingQuickSticky,
    addStickyNoteItem,
    editStickyNoteItem,
    removeStickyNoteItem,
    voiceNotes,
    activeQuote,
    refreshQuote,
    saveTask,
    saveTrack,
    removeTask,
    todayStr,
    nowClock,
    cycleThemeMode,
    applyAppearanceSettings,
    saveSettingValue,
    updateSmartReminder,
    snoozeSmartReminder,
    toggleTimer,
    selectTimerTrack,
    completeTaskById,
    registerTourTarget,
    tourVisible,
    replayTour,
    triggerCelebration,
    strictFocusLockActive,
    waterGlasses,
    waterGoalGlasses,
    addWaterGlass,
    brainDumps,
    addBrainDumpItem,
    removeBrainDumpItem,
    toggleTaskMitItem,
    saveSprintRecallNote,
  } = useApp();

  const [trackModalVisible, setTrackModalVisible] = useState(false);
  const [taskModalVisible, setTaskModalVisible] = useState(false);
  const [prefilledTaskTitle, setPrefilledTaskTitle] = useState('');
  const [reminderModalVisible, setReminderModalVisible] = useState(false);
  const [scheduleModeVisible, setScheduleModeVisible] = useState(false);
  const [scanSheetVisible, setScanSheetVisible] = useState(false);
  const [appTimersVisible, setAppTimersVisible] = useState(false);
  const [calendarPopupVisible, setCalendarPopupVisible] = useState(false);
  const [focusToolsVisible, setFocusToolsVisible] = useState(false);
  const [focusToolsTab, setFocusToolsTab] = useState('pomodoro');
  const [stickyDragging, setStickyDragging] = useState(false);
  const [zenShowAll, setZenShowAll] = useState(false);

  // Live Android Screen-Time UsageStats state
  const nativeUsageAvailable = hasNativeUsageStats();
  const [usageGranted, setUsageGranted] = useState(false);
  const [liveUsageApps, setLiveUsageApps] = useState([]);

  const refreshLiveScreenTime = async () => {
    if (!nativeUsageAvailable) return;
    try {
      const granted = await hasUsageAccess();
      setUsageGranted(Boolean(granted));
      if (granted) {
        const rows = await getTodayAppUsage();
        setLiveUsageApps(Array.isArray(rows) ? rows.slice(0, 5) : []);
      }
    } catch {
      // non-fatal
    }
  };

  useEffect(() => {
    const id = setTimeout(() => {
      refreshLiveScreenTime();
    }, 0);
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') refreshLiveScreenTime();
    });
    return () => {
      clearTimeout(id);
      sub?.remove?.();
    };
  }, [nativeUsageAvailable]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compact 7-day interactive calendar strip anchored around today
  const weekDaysStrip = useMemo(() => {
    const base = new Date(nowClock);
    base.setHours(0, 0, 0, 0);
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const out = [];
    for (let offset = -2; offset <= 4; offset += 1) {
      const d = new Date(base);
      d.setDate(base.getDate() + offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${day}`;
      const hasTask = tasks.some(
        (t) => Number(t.is_completed) === 0 && (t.task_type === 'ROUTINE' || t.scheduled_date === dateStr)
      );
      out.push({
        dateStr,
        letter: dayLetters[d.getDay()],
        dayNum: d.getDate(),
        isToday: offset === 0,
        hasTask,
      });
    }
    return out;
  }, [nowClock, tasks]);

  // Thinking Kit: Quick Brain Dump & Feynman 1-Line Post-Sprint Recall
  const [brainDumpDraft, setBrainDumpDraft] = useState('');
  const [brainDumpOpen, setBrainDumpOpen] = useState(false);
  const [feynmanPrompt, setFeynmanPrompt] = useState(null); // { logId, durationMinutes }
  const [feynmanDraft, setFeynmanDraft] = useState('');

  // Long-Press / Palette Live On-Screen Theme Quick-Changer
  const [liveThemeOpen, setLiveThemeOpen] = useState(false);
  const [showInlineWheel, setShowInlineWheel] = useState(false);
  const appearanceBackupRef = useRef(null);
  const colorThemeRef = useRef(settings.color_theme || 'coral');
  useEffect(() => {
    colorThemeRef.current = settings.color_theme || 'coral';
  }, [settings.color_theme]);

  const openLiveThemeBar = () => {
    if (liveThemeOpen) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    appearanceBackupRef.current = {
      theme_mode: settings.theme_mode || 'system',
      color_theme: settings.color_theme || 'coral',
      custom_accent_hex: settings.custom_accent_hex || '#FF5A36',
      cockpit_mode: settings.cockpit_mode || 'internship',
      companion_id: settings.companion_id || 'study_book',
      home_card_style: settings.home_card_style || 'neumorphic',
      home_border_glow: settings.home_border_glow || 'subtle',
      home_dock_shape: settings.home_dock_shape || 'squircle',
      home_dock_style: settings.home_dock_style || 'vibrant',
    };
    setShowInlineWheel(false);
    setLiveThemeOpen(true);
  };

  const handleCancelLiveTheme = async () => {
    const snap = appearanceBackupRef.current;
    setLiveThemeOpen(false);
    setShowInlineWheel(false);
    if (snap) {
      await applyAppearanceSettings(snap);
    }
  };

  const handleApplyLiveTheme = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    appearanceBackupRef.current = null;
    setLiveThemeOpen(false);
    setShowInlineWheel(false);
  };

  const cycleLiveAccentByDelta = (delta) => {
    const curKey = normalizeColorThemeKey(colorThemeRef.current);
    const curIdx = Math.max(
      0,
      COLOR_THEMES.findIndex((t) => t.key === curKey)
    );
    const nextIdx = (curIdx + delta + COLOR_THEMES.length) % COLOR_THEMES.length;
    const nextTheme = COLOR_THEMES[nextIdx];
    Haptics.selectionAsync().catch(() => {});
    applyAppearanceSettings({ color_theme: nextTheme.key });
  };

  const liveSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          !showInlineWheel && Math.abs(g.dx) > 34 && Math.abs(g.dx) > Math.abs(g.dy) * 1.35,
        onPanResponderRelease: (_, g) => {
          const curKey = normalizeColorThemeKey(settings.color_theme || 'coral');
          const curIdx = Math.max(0, COLOR_THEMES.findIndex((t) => t.key === curKey));
          if (g.dx <= -38) {
            const nextTheme = COLOR_THEMES[(curIdx + 1) % COLOR_THEMES.length];
            Haptics.selectionAsync().catch(() => {});
            applyAppearanceSettings({ color_theme: nextTheme.key });
          } else if (g.dx >= 38) {
            const nextTheme = COLOR_THEMES[(curIdx - 1 + COLOR_THEMES.length) % COLOR_THEMES.length];
            Haptics.selectionAsync().catch(() => {});
            applyAppearanceSettings({ color_theme: nextTheme.key });
          }
        },
      }),
    [showInlineWheel, settings.color_theme, applyAppearanceSettings]
  );

  const scrollViewRef = useRef(null);
  const stickyYRef = useRef(0);

  // Launch Multi-Corner AppTourOverlay 400ms after HomeScreen mounts on first login
  useEffect(() => {
    if (settings.has_completed_tour === '1' || tourVisible) return undefined;
    const timer = setTimeout(() => {
      scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
      replayTour();
    }, 400);
    return () => clearTimeout(timer);
  }, [settings.has_completed_tour]);

  useEffect(() => {
    if (!pendingQuickSticky) return;
    const id = setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, stickyYRef.current - 12),
        animated: true,
      });
      consumePendingQuickSticky();
    }, 350);
    return () => clearTimeout(id);
  }, [pendingQuickSticky, consumePendingQuickSticky]);

  const goalTracks = useMemo(() => tracks.filter((t) => t.goal_type === 'GOAL'), [tracks]);
  const primaryExam = exams[0] || null;
  const dailyWish = useMemo(
    () =>
      getDailyWish(nowClock, {
        country: settings.user_country || 'India',
        state: settings.user_state || 'Tamil Nadu',
        birthdayMMDD: settings.user_birthday_mmdd || '',
        anniversaryMMDD: settings.user_anniversary_mmdd || '',
        userName: settings.user_name || '',
      }),
    [
      nowClock,
      settings.user_country,
      settings.user_state,
      settings.user_birthday_mmdd,
      settings.user_anniversary_mmdd,
      settings.user_name,
    ]
  );
  const resolvedAudience = useMemo(() => resolveAudienceMode(settings), [settings]);
  const audienceLabels = useMemo(
    () => getAudienceModeLabels(settings),
    [settings]
  );

  const isZen = cockpitMode === 'zen' && !zenShowAll;
  const isStudentMode = resolvedAudience === 'student';
  const activeCockpitMeta = COCKPIT_MODES.find((c) => c.key === cockpitMode) || COCKPIT_MODES[0];

  const todayMits = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            Number(t.is_mit) === 1 &&
            Number(t.is_completed) === 0 &&
            (t.task_type === 'ROUTINE' || t.scheduled_date === todayStr)
        )
        .slice(0, 3),
    [tasks, todayStr]
  );

  const todayReflection = useMemo(
    () => reflections.find((r) => r.reflection_date === todayStr) || null,
    [reflections, todayStr]
  );

  const heatmap = useMemo(
    () => computeThirtyDayHabitHeatmap(tasks, workLogs, nowClock),
    [tasks, workLogs, nowClock]
  );

  const upcomingReminders = useMemo(
    () =>
      (reminders || [])
        .filter((r) => Number(r.is_done) === 0 && r.status !== 'ABSENT')
        .filter((r) => Number(r.repeat_daily) === 1 || String(r.reminder_date) >= todayStr)
        .slice(0, 2),
    [reminders, todayStr]
  );

  const todayLoggedMin = analytics.weeklyBars.find((b) => b.isToday)?.minutes || 0;
  const distractionApps = parseDistractionApps(settings.distraction_apps_json);
  const displayScreenTimeApps =
    usageGranted && liveUsageApps.some((a) => a.totalMinutes > 0)
      ? liveUsageApps.slice(0, 4).map((a) => ({ name: a.appName, minutes: a.totalMinutes, live: true }))
      : distractionApps.map((a) => ({ name: a.name, minutes: a.minutes, live: false }));
  const impact = computeDistractionImpact(displayScreenTimeApps, todayLoggedMin);
  const impactColor =
    impact.severity === 'high' ? '#EF4444' : impact.severity === 'moderate' ? '#F59E0B' : '#10B981';

  const waterRatio = Math.min(1, waterGlasses / Math.max(1, waterGoalGlasses));

  const handleOpenQuickAddTask = async (initialTitle = '') => {
    if (tracks.length === 0 && typeof saveTrack === 'function') {
      try {
        await saveTrack({
          name: 'General',
          color_hex: theme.accent || '#FF5A36',
          icon_name: 'rocket-outline',
          goal_type: 'GOAL',
          target_minutes: 600,
          period: 'WEEKLY',
        });
      } catch {
        // still open task modal cleanly
      }
    }
    setPrefilledTaskTitle(typeof initialTitle === 'string' ? initialTitle : '');
    setTaskModalVisible(true);
  };

  const handleTimerPress = async () => {
    if (tracks.length === 0 && typeof saveTrack === 'function') {
      try {
        await saveTrack({
          name: 'General',
          color_hex: theme.accent || '#FF5A36',
          icon_name: 'rocket-outline',
          goal_type: 'GOAL',
          target_minutes: 600,
          period: 'WEEKLY',
        });
      } catch {
        // fall through
      }
    }
    const res = await toggleTimer('');
    if (res?.needsTrack) {
      Alert.alert('Starting Focus Block', 'Tap Play again once your default track initializes.');
      return;
    }
    if (res && res.running === false && res.stoppedLogId) {
      setFeynmanPrompt({
        logId: res.stoppedLogId,
        durationMinutes: res.durationMinutes || 1,
      });
      setFeynmanDraft('');
    }
  };

  const handleParkBrainDump = async () => {
    const clean = brainDumpDraft.trim();
    if (!clean) return;
    await addBrainDumpItem(clean);
    setBrainDumpDraft('');
  };

  const handleQuickStartStarter = async (starter) => {
    if (!starter) return;
    let tid = tracks[0]?.id || null;
    if (!tid && typeof saveTrack === 'function') {
      tid = await saveTrack({
        name: 'General Focus',
        color_hex: theme.accent || '#FF5A36',
        icon_name: 'rocket-outline',
        goal_type: 'GOAL',
        target_minutes: 600,
        period: 'WEEKLY',
      });
    }
    const nowHHMM = formatTimeHHMM(new Date());
    const endHHMM = addMinutesToHHMM(nowHHMM, starter.durationMin || 50);
    await saveTask({
      track_id: tid || 1,
      title: starter.title,
      scheduled_date: todayStr,
      from_time: nowHHMM,
      to_time: endHHMM,
      visible_from_time: nowHHMM,
      due_time: endHHMM,
      pre_alert_minutes: 10,
      task_type: starter.task_type || 'NORMAL',
      priority: starter.is_mit ? 2 : 1,
      pin_to_widget: 1,
      is_mit: starter.is_mit ? 1 : 0,
      cognitive_load: starter.cognitive_load || 'DEEP',
    });
  };

  const getHeatmapCellColor = (state) => {
    if (state === 'completed_high') return '#10B981';
    if (state === 'completed_med') return '#34D399';
    if (state === 'completed_low') return 'rgba(16, 185, 129, 0.42)';
    if (state === 'missed') return 'rgba(239, 68, 68, 0.48)';
    return theme.trackBg;
  };

  const renderExamReadinessCard = () => (
    <NeuCard theme={theme} padding={13} style={{ marginBottom: 12 }}>
      {primaryExam ? (
        <TouchableOpacity activeOpacity={0.82} onPress={() => navigation.navigate('Tasks')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Ionicons name="school" size={16} color={theme.accent} />
              <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '800', color: theme.text, flex: 1 }}>
                {primaryExam.title}
              </Text>
            </View>
            <View style={[styles.inlineBadge, { backgroundColor: theme.accentSoft }]}>
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>
                {primaryExam.daysLeft < 0
                  ? 'Completed'
                  : primaryExam.daysLeft === 0
                    ? 'Exam Today!'
                    : `${primaryExam.daysLeft}d left`}{' '}
                · {primaryExam.readinessPct}% Ready
              </Text>
            </View>
          </View>
          <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 8 }}>
            <View
              style={{
                height: '100%',
                width: `${Math.max(4, primaryExam.readinessPct)}%`,
                backgroundColor: '#10B981',
                borderRadius: 999,
              }}
            />
          </NeuRecessed>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          onPress={() => navigation.navigate('Tasks')}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Ionicons name="school-outline" size={16} color={theme.accent} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
              Exam Countdown & 1-3-7 Spaced Revision
            </Text>
          </View>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>+ Add Exam →</Text>
        </TouchableOpacity>
      )}
    </NeuCard>
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.bg }]}
      {...(liveThemeOpen ? liveSwipeResponder.panHandlers : {})}
    >
      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!stickyDragging}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          liveThemeOpen && { paddingBottom: showInlineWheel ? 360 : 220 },
        ]}
      >
        <Pressable onLongPress={openLiveThemeBar} delayLongPress={420}>
        {/* 1. Brand Bar (Unclipped AMG Focus Flow Logo) + Greeting + Streak + Mode Chips */}
        <RollInView delay={0} duration={260}>
          <View
            ref={(el) => registerTourTarget('home_header', el)}
            collapsable={false}
            style={{ marginBottom: 12 }}
          >
            <NeuCard theme={theme} padding={14}>
              {/* Dedicated padded logo row — guaranteed zero clipping on every screen size */}
              <View style={styles.brandRow}>
                <View style={styles.brandLogoSlot}>
                  <AppLogoIcon size={40} theme={theme} animated showRing />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.brandTitle, { color: theme.text }]} numberOfLines={1}>
                    AMG Focus Flow
                  </Text>
                  <Text style={[styles.liveDate, { color: theme.accent, marginTop: 0 }]} numberOfLines={1}>
                    {formatHeaderDate(nowClock)}
                  </Text>
                </View>
                <View style={styles.topIconRow}>
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => setScanSheetVisible(true)}
                    accessibilityLabel="Scan or Upload Timetable, Roster, or Exam Schedule"
                    style={[
                      styles.miniCustomizeBtn,
                      {
                        backgroundColor: theme.accentSoft,
                        borderColor: theme.accentBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name="camera-outline"
                      size={15}
                      color={theme.accent}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={openLiveThemeBar}
                    onLongPress={() => navigation.navigate('ThemeSettings')}
                    accessibilityLabel="Quick Live Theme & Elements Customizer"
                    style={[
                      styles.miniCustomizeBtn,
                      {
                        backgroundColor: liveThemeOpen ? theme.accent : theme.surfaceElevated,
                        borderColor: theme.accentBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name="color-palette-outline"
                      size={15}
                      color={liveThemeOpen ? '#FFFFFF' : theme.accent}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={cycleThemeMode}
                    style={[
                      styles.modeChip,
                      { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed },
                    ]}
                  >
                    <Ionicons
                      name={
                        themeModeSetting === 'system'
                          ? 'contrast-outline'
                          : effectiveBaseMode === 'amoled'
                            ? 'planet-outline'
                            : effectiveBaseMode === 'dark'
                              ? 'moon'
                              : 'sunny-outline'
                      }
                      size={13}
                      color={theme.accent}
                    />
                    <Text style={[styles.modeChipText, { color: theme.text }]}>
                      {themeModeSetting === 'system'
                        ? 'Auto'
                        : effectiveBaseMode === 'amoled'
                          ? 'OLED'
                          : effectiveBaseMode === 'dark'
                            ? 'Dark'
                            : 'Light'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.headerDivider} />

              <View style={styles.headerBlock}>
                <TouchableOpacity
                  activeOpacity={0.92}
                  onPress={() =>
                    triggerCelebration({
                      mode: activeTimer ? 'dance_peacock' : 'thinking_peacock',
                      title: activeTimer ? 'Deep Flow Mode!' : 'Ready for a Quick Win?',
                      subtitle: activeTimer
                        ? 'Positive distraction keeps you energized!'
                        : 'Pick 1 small task and build momentum.',
                      duration: 1850,
                    })
                  }
                  onLongPress={openLiveThemeBar}
                  delayLongPress={360}
                  style={styles.nameFullRow}
                >
                  <CompanionMascot
                    companionId={companionId}
                    mood={settings.smiley_mood || 'happy'}
                    state={activeTimer ? 'dance' : 'idle'}
                    accent={theme.accent}
                    size={48}
                    showPulseRing={Boolean(activeTimer)}
                    onPress={() =>
                      triggerCelebration({
                        mode: companionId === 'peacock' ? 'dance_peacock' : 'heart_eyes',
                        companionId,
                        companionState: 'dance',
                        title: 'Keep Shining!',
                        subtitle: 'Tap any task to celebrate your progress.',
                        duration: 1750,
                      })
                    }
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.greeting, { color: theme.textMuted }]}>
                      {getDynamicGreeting(nowClock)}
                    </Text>
                    <Text style={[styles.userNameFull, { color: theme.text }]}>
                      {settings.user_name || 'Friend'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.metaPillRow}>
                  <ModeBadge
                    settings={settings}
                    theme={theme}
                    onPress={openLiveThemeBar}
                  />

                  <View
                    style={[
                      styles.streakPill,
                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                      🔥 {analytics.streakDays}d Streak
                    </Text>
                  </View>

                  <View ref={(el) => registerTourTarget('home_schedule_mode', el)} collapsable={false}>
                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={() => setScheduleModeVisible(true)}
                      style={[
                        styles.presetPill,
                        { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
                      ]}
                    >
                      <Text style={[styles.presetText, { color: theme.text }]} numberOfLines={1}>
                        {settings.schedule_mode === 'EXAM'
                          ? 'Exam Week'
                          : settings.schedule_mode === 'PREP'
                            ? 'Prep Week'
                            : 'Normal Week'}
                      </Text>
                      <Ionicons name="caret-down" size={11} color={theme.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {settings.show_wishes !== 'false' && dailyWish?.text ? (
                <View
                  style={[
                    styles.quoteBox,
                    {
                      backgroundColor: dailyWish.isOccasion ? theme.accentSoft : theme.trackBg,
                      borderColor: dailyWish.isOccasion ? theme.accentBorder : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text style={[styles.quoteText, { color: dailyWish.isOccasion ? theme.accent : theme.textMuted, fontWeight: '700' }]} numberOfLines={2}>
                    {dailyWish.text}
                  </Text>
                </View>
              ) : activeQuote && !isZen ? (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={refreshQuote}
                  style={[
                    styles.quoteBox,
                    { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed },
                  ]}
                >
                  <Text style={[styles.quoteText, { color: theme.textMuted }]} numberOfLines={2}>
                    “{activeQuote.text}”
                  </Text>
                </TouchableOpacity>
              ) : null}
            </NeuCard>
          </View>

          {/* 2. ACTIVE TASKS AT THE VERY TOP (Immediate Priority Visibility) */}
          <NeuCard theme={theme} padding={14} style={{ marginBottom: 12 }}>
            <View style={styles.previewHeader}>
              <View style={styles.previewTitleRow}>
                <Ionicons name="checkbox" size={16} color={theme.accent} />
                <View>
                  <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0, fontSize: 14.5 }]}>
                    Today’s Active Tasks
                  </Text>
                  <Text style={{ fontSize: 9.5, fontWeight: '700', color: theme.textMuted }}>
                    {audienceLabels.scheduleTitle}
                  </Text>
                </View>
                {activeWindowTasks.length > 0 ? (
                  <View style={[styles.inlineBadge, { backgroundColor: theme.accentSoft }]}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: theme.accent }}>
                      {activeWindowTasks.length} Due
                    </Text>
                  </View>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => handleOpenQuickAddTask('')}
                  style={{
                    backgroundColor: theme.accent,
                    paddingHorizontal: 10,
                    paddingVertical: 4.5,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>+ Add</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
                  <Text style={[styles.viewAll, { color: theme.accent }]}>All →</Text>
                </TouchableOpacity>
              </View>
            </View>

            {activeWindowTasks.length > 0 ? (
              activeWindowTasks.slice(0, 4).map((task) => {
                const tr = trackMap[Number(task.track_id)];
                const isMit = Number(task.is_mit) === 1;
                const isDeep = task.cognitive_load !== 'LIGHT';
                return (
                  <TouchableOpacity
                    key={`top-task-${task.id}`}
                    activeOpacity={0.78}
                    onPress={() => completeTaskById(task.id)}
                    style={[
                      styles.previewTaskRow,
                      {
                        backgroundColor: theme.trackBg,
                        borderColor: isMit ? 'rgba(245, 158, 11, 0.45)' : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <View style={[styles.checkCircle, { borderColor: isMit ? '#F59E0B' : theme.accent }]} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={[styles.previewTaskTitle, { color: theme.text }]}>
                        {isMit ? '⭐ ' : ''}{task.title}
                      </Text>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: tr?.color_hex || theme.accent }}>
                        {isDeep ? '⚡ Deep' : '🍃 Light'} · {tr?.name || 'Focus'} · Due {formatTime12h(task.due_time)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => toggleTaskMitItem(task.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name={isMit ? 'star' : 'star-outline'} size={16} color={isMit ? '#F59E0B' : theme.textSoft} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })
            ) : (
              <View style={{ paddingTop: 4, gap: 8 }}>
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => handleOpenQuickAddTask('')}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    backgroundColor: theme.trackBg,
                    borderColor: theme.accentBorder,
                    borderWidth: 1,
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                  }}
                >
                  <Ionicons name="add-circle" size={20} color={theme.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                      No active tasks scheduled right now
                    </Text>
                    <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                      Tap here to add your own task, or pick a quick template:
                    </Text>
                  </View>
                </TouchableOpacity>
                <SmartStarterStrip
                  items={SMART_TASK_STARTERS.slice(0, 3)}
                  onSelect={handleQuickStartStarter}
                  theme={theme}
                  heading=""
                />
              </View>
            )}

            {/* Compact 7-Day Inline Calendar Strip (keeps Calendar visible on Home!) */}
            <View style={{ marginTop: 11, paddingTop: 9, borderTopWidth: 1, borderTopColor: theme.accentBorderRecessed }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.6 }}>
                  THIS WEEK CALENDAR
                </Text>
                <TouchableOpacity onPress={() => setCalendarPopupVisible(true)}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>
                    Regional Cal →
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 5 }}>
                {weekDaysStrip.map((d) => (
                  <TouchableOpacity
                    key={d.dateStr}
                    onPress={() => navigation.navigate('Calendar')}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      paddingVertical: 6,
                      borderRadius: 12,
                      backgroundColor: d.isToday ? theme.accent : theme.trackBg,
                      borderWidth: 1,
                      borderColor: d.isToday ? theme.accent : theme.accentBorderRecessed,
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: '700', color: d.isToday ? '#FFFFFF' : theme.textMuted }}>
                      {d.letter}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: d.isToday ? '#FFFFFF' : theme.text, marginTop: 1 }}>
                      {d.dayNum}
                    </Text>
                    <View
                      style={{
                        width: 4.5,
                        height: 4.5,
                        borderRadius: 2.5,
                        marginTop: 2,
                        backgroundColor: d.hasTask ? (d.isToday ? '#FFFFFF' : theme.accent) : 'transparent',
                      }}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </NeuCard>

          {/* 3. Interactive Customizable Quick-Action Icon Dock (Drag ←/→ + Shapes + Colors) */}
          <View
            ref={(el) => registerTourTarget('home_quick_actions', el)}
            collapsable={false}
          >
            <HomeQuickIconDock
              settings={settings}
              theme={theme}
              onSaveSetting={saveSettingValue}
              items={[
                {
                  id: 'scan',
                  shortLabel: 'Scan',
                  icon: 'camera-outline',
                  onPress: () => setScanSheetVisible(true),
                },
                {
                  id: 'task',
                  shortLabel: 'Task',
                  icon: 'add-circle-outline',
                  onPress: () => handleOpenQuickAddTask(''),
                },
                {
                  id: 'pomodoro',
                  shortLabel: 'Yoga/25m',
                  icon: 'leaf-outline',
                  onPress: () => {
                    setFocusToolsTab('pomodoro');
                    setFocusToolsVisible(true);
                  },
                },
                {
                  id: 'themes',
                  shortLabel: 'Themes',
                  icon: 'color-palette-outline',
                  onPress: () => navigation.navigate('ThemeSettings'),
                },
                {
                  id: 'widgets',
                  shortLabel: 'Widgets',
                  icon: 'grid-outline',
                  onPress: () => navigation.navigate('WidgetStudio'),
                },
                {
                  id: 'notes',
                  shortLabel: 'Notes',
                  icon: 'bulb-outline',
                  badge: voiceNotes.length > 0 ? String(voiceNotes.length) : '',
                  onPress: () => navigation.navigate('Notes'),
                },
                {
                  id: 'sticky',
                  shortLabel: 'Sticky',
                  icon: 'document-text-outline',
                  badge: stickyNotes.length > 0 ? String(stickyNotes.length) : '',
                  onPress: () => navigation.navigate('StickyNotes'),
                },
                {
                  id: 'reminder',
                  shortLabel: 'Remind',
                  icon: 'alarm-outline',
                  onPress: () => setReminderModalVisible(true),
                },
                {
                  id: 'brain',
                  shortLabel: 'Dump',
                  icon: 'flash-outline',
                  badge: brainDumps.length > 0 ? String(brainDumps.length) : '',
                  onPress: () => setBrainDumpOpen((v) => !v),
                },
              ]}
            />
          </View>
        </RollInView>

        <RollInView delay={50} duration={280}>
          {/* Student Mode puts Exam Countdown & Readiness first */}
          {isStudentMode ? renderExamReadinessCard() : null}

          {/* 3. Active Focus Timer + Brain Dump Parking + Feynman Post-Sprint Recall */}
          <NeuCard theme={theme} style={{ marginBottom: 12 }}>
            <View style={styles.timerRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => goalTracks.length > 0 && setTrackModalVisible(true)}
                style={{ flex: 1, paddingRight: 10 }}
              >
                <View style={styles.trackLabelRow}>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: activeTimer ? '#10B981' : currentTimerTrack?.color_hex || theme.accent },
                    ]}
                  />
                  <Text style={[styles.activeTrackUpper, { color: theme.accent }]} numberOfLines={1}>
                    {(currentTimerTrack?.name || 'Focus Session').toUpperCase()}
                  </Text>
                  {goalTracks.length > 1 ? (
                    <Ionicons name="chevron-down" size={13} color={theme.textMuted} />
                  ) : null}
                </View>

                <LiveTimerDigits color={theme.text} />

                <Text style={[styles.timerSub, { color: theme.textMuted }]}>
                  {activeTimer
                    ? 'In flow — park stray thoughts in Brain Dump below'
                    : 'Tap Play or start a 25/5 Pomodoro sprint'}
                  {strictFocusLockActive ? ' · Strict Lock ON' : ''}
                </Text>
              </TouchableOpacity>

              <NeuButton
                variant="coral"
                circular
                diameter={54}
                theme={theme}
                onPress={handleTimerPress}
                accessibilityLabel={activeTimer ? 'Pause focus timer' : 'Start focus timer'}
              >
                <Ionicons name={activeTimer ? 'pause' : 'play'} size={22} color="#FFFFFF" />
              </NeuButton>
            </View>

            {/* Feynman 1-Line Post-Sprint Recall Prompt (Active Thinking Booster) */}
            {feynmanPrompt ? (
              <View
                style={{
                  marginTop: 12,
                  padding: 10,
                  borderRadius: 14,
                  backgroundColor: theme.accentSoft,
                  borderWidth: 1,
                  borderColor: theme.accent,
                  gap: 7,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
                    🧠 {feynmanPrompt.durationMinutes}m Logged — 1-Line Feynman Recall
                  </Text>
                  <TouchableOpacity onPress={() => setFeynmanPrompt(null)}>
                    <Ionicons name="close" size={16} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <NeuRecessed theme={theme} radius={10} padding={2} style={{ flex: 1 }}>
                    <TextInput
                      value={feynmanDraft}
                      onChangeText={setFeynmanDraft}
                      placeholder="What did you figure out, or what's the next step?"
                      placeholderTextColor={theme.textSoft}
                      style={{ paddingHorizontal: 9, paddingVertical: 5, fontSize: 12, fontWeight: '600', color: theme.text }}
                    />
                  </NeuRecessed>
                  <TouchableOpacity
                    onPress={async () => {
                      await saveSprintRecallNote(feynmanPrompt.logId, feynmanDraft);
                      setFeynmanPrompt(null);
                      setFeynmanDraft('');
                    }}
                    style={{ backgroundColor: theme.accent, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>Save</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {/* 10-Second Brain Dump Parking (auto-shown while timer runs OR when toggled) */}
            {activeTimer || brainDumpOpen || brainDumps.length > 0 ? (
              <View
                style={{
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: theme.accentBorderRecessed,
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <NeuRecessed theme={theme} radius={11} padding={2} style={{ flex: 1 }}>
                    <TextInput
                      value={brainDumpDraft}
                      onChangeText={setBrainDumpDraft}
                      onSubmitEditing={handleParkBrainDump}
                      placeholder="⚡ Quick Brain Dump: park a distracting thought..."
                      placeholderTextColor={theme.textSoft}
                      style={{ paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontWeight: '600', color: theme.text }}
                    />
                  </NeuRecessed>
                  <TouchableOpacity
                    onPress={handleParkBrainDump}
                    style={{
                      backgroundColor: theme.trackBg,
                      borderWidth: 1,
                      borderColor: theme.accentBorder,
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: 11,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>Park</Text>
                  </TouchableOpacity>
                </View>

                {brainDumps.slice(0, 3).map((bd) => (
                  <View
                    key={`bd-${bd.id}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 7,
                      backgroundColor: theme.trackBg,
                      borderRadius: 10,
                      paddingHorizontal: 9,
                      paddingVertical: 6,
                    }}
                  >
                    <Ionicons name="bulb-outline" size={13} color={theme.accent} />
                    <Text numberOfLines={1} style={{ flex: 1, fontSize: 11.5, fontWeight: '600', color: theme.text }}>
                      {bd.text}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        const txt = bd.text;
                        removeBrainDumpItem(bd.id);
                        handleOpenQuickAddTask(txt);
                      }}
                      style={{ backgroundColor: theme.accentSoft, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7 }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: theme.accent }}>→ Task</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => removeBrainDumpItem(bd.id)}>
                      <Ionicons name="close-circle-outline" size={15} color={theme.textSoft} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Exam Readiness Strip inside Timer Card for Internship Mode */}
            {!isStudentMode && !isZen ? (
              <View
                style={{
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: theme.accentBorderRecessed,
                }}
              >
                {primaryExam ? (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => navigation.navigate('Tasks')}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '800', color: theme.text, flex: 1 }}>
                      🎓 {primaryExam.title}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                      {primaryExam.daysLeft <= 0 ? 'Today' : `${primaryExam.daysLeft}d left`} · {primaryExam.readinessPct}%
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('Tasks')}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textMuted }}>
                      🎓 Exam Countdown & 1-3-7 Spaced Revision
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>+ Add →</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}
          </NeuCard>

          {/* 4. Water / Brain-Hydration Liquid Progress Bar */}
          <NeuCard theme={theme} padding={12} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: 'rgba(14, 165, 233, 0.16)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="water" size={15} color="#0EA5E9" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                    Water & Brain Hydration
                  </Text>
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#0EA5E9' }}>
                    {waterGlasses} / {waterGoalGlasses} glasses ({waterGlasses * 250} ml)
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => addWaterGlass(-1)}
                  disabled={waterGlasses <= 0}
                  style={[
                    styles.waterStepBtn,
                    { backgroundColor: theme.trackBg, opacity: waterGlasses <= 0 ? 0.4 : 1 },
                  ]}
                >
                  <Ionicons name="remove" size={15} color={theme.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => addWaterGlass(1)}
                  style={[styles.waterAddPill, { backgroundColor: '#0EA5E9' }]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>+1 💧</Text>
                </TouchableOpacity>
              </View>
            </View>

            <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 9 }}>
              <View
                style={{
                  height: '100%',
                  width: `${Math.max(4, Math.round(waterRatio * 100))}%`,
                  backgroundColor: '#0EA5E9',
                  borderRadius: 999,
                }}
              />
            </NeuRecessed>
          </NeuCard>

          {/* Top-3 Most Important Tasks (MITs) Pin Card */}
          {todayMits.length > 0 ? (
            <NeuCard theme={theme} padding={13} style={{ marginBottom: 12 }}>
              <View style={styles.previewHeader}>
                <View style={styles.previewTitleRow}>
                  <Ionicons name="star" size={14} color="#F59E0B" />
                  <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0, fontSize: 13.5 }]}>
                    Today’s Top-3 MITs ({todayMits.length}/3)
                  </Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
                  <Text style={[styles.viewAll, { color: theme.accent }]}>Edit</Text>
                </TouchableOpacity>
              </View>
              {todayMits.map((task) => {
                const tr = trackMap[Number(task.track_id)];
                const isDeep = task.cognitive_load !== 'LIGHT';
                return (
                  <TouchableOpacity
                    key={`mit-${task.id}`}
                    activeOpacity={0.78}
                    onPress={() => completeTaskById(task.id)}
                    style={[
                      styles.previewTaskRow,
                      { backgroundColor: theme.trackBg, borderColor: 'rgba(245, 158, 11, 0.35)' },
                    ]}
                  >
                    <View style={[styles.checkCircle, { borderColor: '#F59E0B' }]} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={[styles.previewTaskTitle, { color: theme.text }]}>
                        {task.title}
                      </Text>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: tr?.color_hex || theme.accent }}>
                        {isDeep ? '⚡ Deep' : '🍃 Light'} · {tr?.name || 'Track'} · {formatTime12h(task.due_time)}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => toggleTaskMitItem(task.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons name="star" size={16} color="#F59E0B" />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </NeuCard>
          ) : null}

          {isZen ? (
            <NeuCard theme={theme} padding={14} style={{ marginBottom: 12 }}>
              <View style={styles.previewHeader}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                  Next Focus Window
                </Text>
                <TouchableOpacity onPress={() => setZenShowAll(true)}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
                    Expand Full Dashboard ↓
                  </Text>
                </TouchableOpacity>
              </View>
              {activeWindowTasks[0] ? (
                <TouchableOpacity
                  onPress={() => completeTaskById(activeWindowTasks[0].id)}
                  style={[styles.previewTaskRow, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}
                >
                  <View style={[styles.checkCircle, { borderColor: theme.accent }]} />
                  <Text style={[styles.previewTaskTitle, { color: theme.text, flex: 1 }]} numberOfLines={1}>
                    {activeWindowTasks[0].title}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.accent }}>
                    {formatTime12h(activeWindowTasks[0].due_time)}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View>
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>
                    Zen window clear — pick a 1-tap starter or breathe deeply:
                  </Text>
                  <SmartStarterStrip
                    items={SMART_TASK_STARTERS.slice(0, 3)}
                    onSelect={handleQuickStartStarter}
                    theme={theme}
                    heading=""
                  />
                </View>
              )}
            </NeuCard>
          ) : (
            <>
              {cockpitMode === 'zen' && zenShowAll ? (
                <TouchableOpacity
                  onPress={() => setZenShowAll(false)}
                  style={{ alignSelf: 'center', marginBottom: 10 }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
                    ↑ Collapse back to Zen Minimal
                  </Text>
                </TouchableOpacity>
              ) : null}

              {/* Smart Wrap-Up Pre-Alert Card */}
              <View style={{ marginBottom: 12 }}>
                <SmartReminderTimerCard
                  theme={theme}
                  settings={settings}
                  nowClock={nowClock}
                  compact
                  onUpdateSmartReminder={updateSmartReminder}
                  onSnooze={snoozeSmartReminder}
                />
              </View>

              {/* Upcoming Reminders Banner */}
              {upcomingReminders.length > 0 ? (
                <NeuCard theme={theme} padding={12} style={{ marginBottom: 12 }}>
                  <View style={styles.reminderBannerHead}>
                    <Ionicons name="alarm-outline" size={14} color={theme.accent} />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text, flex: 1 }}>
                      Upcoming Reminders
                    </Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Calendar')}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.accent }}>Manage</Text>
                    </TouchableOpacity>
                  </View>
                  {upcomingReminders.map((rem) => (
                    <View key={rem.id} style={[styles.reminderRow, { backgroundColor: theme.trackBg }]}>
                      <TouchableOpacity
                        onPress={() => toggleReminderDone(rem.id, true)}
                        style={[styles.remCheck, { borderColor: theme.accent }]}
                      />
                      <Text numberOfLines={1} style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.text }}>
                        {rem.title}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                        {Number(rem.repeat_daily) === 1 ? 'Daily · ' : ''}
                        {formatTime12h(rem.reminder_time)}
                      </Text>
                    </View>
                  ))}
                </NeuCard>
              ) : null}

              {/* 5. Active Window & Visual Now -> Next Timeline + Screen-Time Impact */}
              <View
                ref={(el) => registerTourTarget('home_daily_split', el)}
                collapsable={false}
                style={{ gap: 12, marginBottom: 12 }}
              >
                <NeuCard theme={theme}>
                  <View style={styles.previewHeader}>
                    <View style={styles.previewTitleRow}>
                      <Ionicons name="time-outline" size={15} color={theme.accent} />
                      <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0 }]}>
                        Now → Next Timeline
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
                      <Text style={[styles.viewAll, { color: theme.accent }]}>View all</Text>
                    </TouchableOpacity>
                  </View>

                  {activeWindowTasks.slice(0, 3).map((task) => {
                    const tr = trackMap[Number(task.track_id)];
                    const isDeep = task.cognitive_load !== 'LIGHT';
                    return (
                      <TouchableOpacity
                        key={`aw-${task.id}`}
                        activeOpacity={0.78}
                        onPress={() => completeTaskById(task.id)}
                        style={[
                          styles.previewTaskRow,
                          { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed },
                        ]}
                      >
                        <View style={[styles.checkCircle, { borderColor: theme.accent }]} />
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={[styles.previewTaskTitle, { color: theme.text }]}>
                            {task.title}
                          </Text>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: tr?.color_hex || theme.accent }}>
                            {isDeep ? '⚡ Deep' : '🍃 Light'} · {tr?.name || 'Track'} · Due {formatTime12h(task.due_time)}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  {dailyTimeSplit.length === 0 ? (
                    <View style={{ paddingTop: 4 }}>
                      <Text style={[styles.emptyPreview, { color: theme.textMuted, paddingVertical: 4 }]}>
                        Your day is open — tap a smart block to fill your timeline instantly:
                      </Text>
                      <SmartStarterStrip
                        items={SMART_TASK_STARTERS}
                        onSelect={handleQuickStartStarter}
                        theme={theme}
                        heading=""
                      />
                    </View>
                  ) : (
                    dailyTimeSplit.slice(0, 5).map((slot) => (
                      <View
                        key={`slot-${slot.id}`}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 9,
                          backgroundColor: theme.trackBg,
                          borderRadius: 12,
                          paddingHorizontal: 10,
                          paddingVertical: 8,
                          marginTop: 6,
                        }}
                      >
                        <View style={{ width: 4, height: 26, borderRadius: 2, backgroundColor: slot.color }} />
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                            {slot.title} {slot.isRoutine ? '· Routine' : ''}
                          </Text>
                          <Text style={{ fontSize: 10.5, color: theme.textMuted, fontWeight: '600' }}>
                            {slot.slotLabel}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '800',
                            color: slot.attendanceStatus === 'ABSENT' ? '#EF4444' : theme.accent,
                          }}
                        >
                          {slot.attendanceStatus === 'ABSENT' ? 'MISSED' : slot.durationLabel}
                        </Text>
                      </View>
                    ))
                  )}
                </NeuCard>

                {/* Screen-Time Impact + Per-App Timers (Real Android UsageStats + Positive Nudges) */}
                <NeuCard theme={theme} padding={14}>
                  <View style={styles.previewHeader}>
                    <View style={styles.previewTitleRow}>
                      <Ionicons name="phone-portrait-outline" size={14} color={impactColor} />
                      <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0, fontSize: 13.5 }]}>
                        Screen-Time & Limits
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setAppTimersVisible(true)}
                      style={[styles.inlineBadge, { backgroundColor: theme.accentSoft }]}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>
                        App Timers ({appTimers.filter((t) => Number(t.is_enabled) === 1).length})
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: usageGranted ? '#10B981' : theme.textMuted }}>
                      {usageGranted
                        ? '● Live Android UsageStats'
                        : nativeUsageAvailable
                          ? '○ Enable Usage Access for real minutes'
                          : '○ Expo Go preview · Live in APK'}
                    </Text>
                    {nativeUsageAvailable && !usageGranted ? (
                      <TouchableOpacity onPress={openAndroidUsageAccessSettings}>
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>Grant →</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        onPress={() =>
                          triggerCelebration({
                            mode: 'thinking_peacock',
                            title: 'Flip Distraction to Learning!',
                            subtitle: activeWindowTasks[0]?.title
                              ? `Try 5m on: "${activeWindowTasks[0].title}"`
                              : 'Swap 5m of scrolling for a quick win.',
                            duration: 2100,
                          })
                        }
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>
                          Nudge ✨
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={{ gap: 6, marginTop: 2 }}>
                    {displayScreenTimeApps.map((app) => (
                      <View
                        key={app.name}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          backgroundColor: theme.trackBg,
                          borderRadius: 11,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                        }}
                      >
                        <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                          {app.name}
                        </Text>
                        {app.live ? (
                          <View style={{ backgroundColor: 'rgba(16,185,129,0.14)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#10B981' }}>
                              {app.minutes}m live
                            </Text>
                          </View>
                        ) : (
                          <>
                            <TouchableOpacity
                              onPress={() => updateDistractionAppMinutes(app.name, -5)}
                              style={styles.miniStep}
                            >
                              <Ionicons name="remove" size={14} color={theme.textMuted} />
                            </TouchableOpacity>
                            <Text style={{ width: 42, textAlign: 'center', fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                              {app.minutes}m
                            </Text>
                            <TouchableOpacity
                              onPress={() => updateDistractionAppMinutes(app.name, 5)}
                              style={styles.miniStep}
                            >
                              <Ionicons name="add" size={14} color={theme.accent} />
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    ))}
                  </View>
                </NeuCard>
              </View>

              {/* 6. 30-Day Habit Consistency Heatmap & 10-Second Night Reflection */}
              <View
                ref={(el) => registerTourTarget('home_heatmap', el)}
                collapsable={false}
                style={{ marginBottom: 12 }}
              >
                <NeuCard theme={theme} padding={14}>
                  <View style={styles.previewHeader}>
                    <View style={styles.previewTitleRow}>
                      <Ionicons name="apps-outline" size={15} color="#10B981" />
                      <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0, fontSize: 14 }]}>
                        30-Day Consistency Heatmap
                      </Text>
                    </View>
                    <View style={[styles.inlineBadge, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#10B981' }}>
                        {heatmap.activeDays}/30 Active ({heatmap.consistencyPct}%)
                      </Text>
                    </View>
                  </View>

                  <View style={styles.heatmapGrid}>
                    {heatmap.cells.map((cell) => (
                      <View
                        key={cell.dateStr}
                        style={[
                          styles.heatmapCell,
                          {
                            backgroundColor: getHeatmapCellColor(cell.state),
                            borderWidth: cell.isToday ? 1.5 : 0.5,
                            borderColor: cell.isToday ? theme.accent : theme.accentBorderRecessed,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 8.5,
                            fontWeight: '800',
                            color:
                              cell.state === 'completed_high' || cell.state === 'completed_med'
                                ? '#FFFFFF'
                                : theme.textMuted,
                          }}
                        >
                          {cell.dayNum}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginBottom: 12 }}>
                    <Text style={{ fontSize: 10, color: theme.textMuted, fontWeight: '700' }}>
                      🟩 Completed intensity · 🟥 Missed ({heatmap.missedDays}d)
                    </Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Stats')}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>
                        Insights →
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* 10-Second Night Reflection Check-In */}
                  <View
                    style={{
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: theme.accentBorderRecessed,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text, marginBottom: 7 }}>
                      🌙 10-Second Daily Reflection {todayReflection ? '· Logged Today' : ''}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 7 }}>
                      {[
                        { id: 'STRONG', label: '🔥 Strong', color: '#10B981' },
                        { id: 'OKAY', label: '🙂 Okay', color: '#3B82F6' },
                        { id: 'DISTRACTED', label: '😴 Distracted', color: '#F59E0B' },
                      ].map((opt) => {
                        const sel = todayReflection?.mood_rating === opt.id;
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            onPress={() => saveDailyReflection(opt.id)}
                            style={{
                              flex: 1,
                              paddingVertical: 8,
                              borderRadius: 11,
                              alignItems: 'center',
                              backgroundColor: sel ? opt.color : theme.trackBg,
                              borderWidth: 1,
                              borderColor: sel ? opt.color : theme.accentBorderRecessed,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: sel ? '#FFFFFF' : theme.text,
                              }}
                            >
                              {opt.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </NeuCard>
              </View>
            </>
          )}
        </RollInView>
        </Pressable>

        {/* 7. Tear-Off Sticky Notes Pad (outside long-press wrapper so drag/tear gestures stay 60fps smooth) */}
        {!isZen ? (
          <View
            ref={(el) => registerTourTarget('home_sticky_pad', el)}
            collapsable={false}
            onLayout={(e) => {
              stickyYRef.current = e.nativeEvent.layout.y;
            }}
          >
            <StickyNotesBoard
              notes={stickyNotes}
              theme={theme}
              onCreateNote={addStickyNoteItem}
              onUpdateNote={editStickyNoteItem}
              onDeleteNote={removeStickyNoteItem}
              onDragStart={() => setStickyDragging(true)}
              onDragEnd={() => setStickyDragging(false)}
              onOpenFullScreen={() => navigation.navigate('StickyNotes')}
            />
          </View>
        ) : null}

        <Pressable
          onLongPress={openLiveThemeBar}
          delayLongPress={400}
          style={{ paddingVertical: 14, alignItems: 'center' }}
        >
          <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textSoft }}>
            Tip: Long-press anywhere on Home to live-preview & swipe themes
          </Text>
        </Pressable>
      </ScrollView>

      {/* Non-Blocking Live On-Screen Theme & Cockpit Quick-Changer (0 RAM when closed) */}
      {liveThemeOpen ? (
        <>
          <View
            style={[
              styles.liveTopBanner,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accent },
            ]}
          >
            <Ionicons name="sparkles" size={13} color={theme.accent} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text, flex: 1 }} numberOfLines={1}>
              {theme.colorThemeName} · Swipe ← / → to cycle
            </Text>
            <TouchableOpacity
              onPress={() => {
                handleApplyLiveTheme();
                navigation.navigate('ThemeSettings');
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>Themes →</Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.liveBottomSheet,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.accent,
                shadowColor: theme.isDark ? '#000000' : theme.shadowDeep,
              },
            ]}
          >
            {/* Row 1: Base Surface (Auto / Light / Dark / OLED #000) */}
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {BASE_SURFACE_MODES.map((bm) => {
                const sel = themeModeSetting === bm.key;
                return (
                  <TouchableOpacity
                    key={bm.key}
                    onPress={() => applyAppearanceSettings({ theme_mode: bm.key })}
                    style={[
                      styles.liveModePill,
                      {
                        backgroundColor: sel ? theme.accent : theme.trackBg,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {bm.key === 'system' ? 'Auto' : bm.key === 'light' ? 'White' : bm.key === 'dark' ? 'Dark' : 'OLED'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Row 2: Scrollable 14 Theme Collection Swatches + 60fps Color Wheel Toggle */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 }}>
                  {COLOR_THEMES.map((ct) => {
                    const sw = effectiveBaseMode === 'light' ? ct.light : ct.dark;
                    const sel = settings.color_theme === ct.key;
                    return (
                      <TouchableOpacity
                        key={ct.key}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          applyAppearanceSettings({ color_theme: ct.key });
                        }}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: sw,
                          borderWidth: sel ? 2.5 : 1,
                          borderColor: sel ? theme.text : 'rgba(128,128,128,0.25)',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {sel ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <TouchableOpacity
                onPress={() => setShowInlineWheel((v) => !v)}
                style={[
                  styles.wheelToggleBtn,
                  {
                    backgroundColor: showInlineWheel ? theme.accent : theme.trackBg,
                    borderColor: theme.accentBorder,
                  },
                ]}
              >
                <Ionicons
                  name="color-filter-outline"
                  size={13}
                  color={showInlineWheel ? '#FFFFFF' : theme.accent}
                />
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: '800',
                    color: showInlineWheel ? '#FFFFFF' : theme.text,
                  }}
                >
                  Wheel
                </Text>
              </TouchableOpacity>
            </View>

            {/* Row 2b: Live Action Companion Quick-Switcher */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 2 }}>
                {COMPANION_OPTIONS.map((comp) => {
                  const sel = companionId === comp.key;
                  return (
                    <TouchableOpacity
                      key={comp.key}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        applyAppearanceSettings({
                          companion_id: comp.key,
                          color_theme: comp.defaultTheme,
                        });
                      }}
                      style={{
                        alignItems: 'center',
                        paddingHorizontal: 6,
                        paddingVertical: 4,
                        borderRadius: 12,
                        backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                        borderWidth: 1,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      }}
                    >
                      <CompanionMascot
                        companionId={comp.key}
                        state={sel ? 'focus' : 'idle'}
                        accent={theme.accent}
                        size={30}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {showInlineWheel ? (
              <View style={{ alignItems: 'center', paddingVertical: 2 }}>
                <ColorWheelPicker
                  size={132}
                  color={settings.custom_accent_hex || theme.accent}
                  theme={theme}
                  onColorChange={(hex) =>
                    applyAppearanceSettings({
                      color_theme: 'custom',
                      custom_accent_hex: hex,
                    })
                  }
                />
              </View>
            ) : null}

            {/* Row 3: Live Card Style + Icon Shape Quick Switchers */}
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {CARD_STYLES.map((cs) => {
                const sel = (settings.home_card_style || 'neumorphic') === cs.key;
                return (
                  <TouchableOpacity
                    key={cs.key}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      applyAppearanceSettings({ home_card_style: cs.key });
                    }}
                    style={[
                      styles.liveModePill,
                      {
                        backgroundColor: sel ? theme.accent : theme.trackBg,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }} numberOfLines={1}>
                      {cs.key === 'neumorphic' ? 'Neumorph' : cs.key === 'glass' ? 'Glass' : 'Flat'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {[
                { id: 'circle', label: '○' },
                { id: 'squircle', label: '▢' },
                { id: 'pill', label: '▭' },
              ].map((sh) => {
                const sel = (settings.home_dock_shape || 'squircle') === sh.id;
                return (
                  <TouchableOpacity
                    key={sh.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      applyAppearanceSettings({ home_dock_shape: sh.id });
                    }}
                    style={[
                      styles.liveModePill,
                      {
                        flex: 0.48,
                        backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: sel ? theme.accent : theme.text }}>
                      {sh.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Row 4: Unified Audience Mode Quick Switcher */}
            <ModeSwitcher
              settings={settings}
              theme={theme}
              compact
              onSelect={(nextAudience, nextCockpit) => {
                Haptics.selectionAsync().catch(() => {});
                applyAppearanceSettings({
                  audience_mode: nextAudience,
                  cockpit_mode: nextCockpit,
                });
              }}
            />

            {/* Row 4: Cancel / Apply */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <NeuButton
                label="Cancel"
                size="sm"
                theme={theme}
                onPress={handleCancelLiveTheme}
                style={{ flex: 0.85 }}
              />
              <NeuButton
                label="Apply Theme ✓"
                variant="coral"
                size="sm"
                theme={theme}
                onPress={handleApplyLiveTheme}
                style={{ flex: 1.15 }}
              />
            </View>
          </View>
        </>
      ) : null}

      {/* Conditionally Mounted Modals (0 Hidden Fiber RAM When Closed) */}
      {trackModalVisible ? (
        <Modal
          visible={trackModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setTrackModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setTrackModalVisible(false)}
            style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}
          >
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
              ]}
            >
              <Text style={[styles.modalTitle, { color: theme.text }]}>Select Active Focus Track</Text>
              {goalTracks.map((tr) => {
                const isSelected = Number(tr.id) === Number(currentTimerTrack?.id);
                return (
                  <TouchableOpacity
                    key={tr.id}
                    onPress={async () => {
                      await selectTimerTrack(tr.id);
                      setTrackModalVisible(false);
                    }}
                    style={[
                      styles.modalOption,
                      {
                        backgroundColor: isSelected ? hexToRgba(tr.color_hex, 0.16) : theme.trackBg,
                        borderColor: isSelected ? tr.color_hex : 'transparent',
                      },
                    ]}
                  >
                    <View style={styles.trackOptionLeft}>
                      <View style={[styles.legendDot, { backgroundColor: tr.color_hex }]} />
                      <Text style={[styles.modalOptionText, { color: theme.text }]}>{tr.name}</Text>
                    </View>
                    {isSelected ? <Ionicons name="checkmark-circle" size={20} color={tr.color_hex} /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </TouchableOpacity>
        </Modal>
      ) : null}

      {taskModalVisible ? (
        <TaskFormModal
          visible={taskModalVisible}
          onClose={() => {
            setTaskModalVisible(false);
            setPrefilledTaskTitle('');
          }}
          onSave={saveTask}
          onDelete={removeTask}
          editingTask={prefilledTaskTitle ? { title: prefilledTaskTitle } : null}
          isNewFromDraft={Boolean(prefilledTaskTitle)}
          initialDate={todayStr}
          tracks={tracks}
          defaultLeadMinutes={Number(settings.default_lead_minutes || 120)}
          theme={theme}
        />
      ) : null}

      {calendarPopupVisible ? (
        <RegionalCalendarPopupModal
          visible={calendarPopupVisible}
          onClose={() => setCalendarPopupVisible(false)}
          onOpenFullCalendar={(dateStr) => navigation.navigate('Calendar', { selectedDate: dateStr })}
          theme={theme}
          country={settings.user_country || 'India'}
          state={settings.user_state || 'Tamil Nadu'}
          regionalMode={settings.regional_calendar_mode || 'auto'}
          todayStr={todayStr}
          nowClock={nowClock}
        />
      ) : null}

      {reminderModalVisible ? (
        <ReminderFormModal
          visible={reminderModalVisible}
          onClose={() => setReminderModalVisible(false)}
          onSave={addReminderItem}
          initialDate={todayStr}
          theme={theme}
        />
      ) : null}

      {scheduleModeVisible ? (
        <ScheduleModeModal
          visible={scheduleModeVisible}
          onClose={() => setScheduleModeVisible(false)}
          currentMode={settings.schedule_mode || 'NORMAL'}
          onApply={applyScheduleMode}
          theme={theme}
        />
      ) : null}

      {scanSheetVisible ? (
        <ScheduleScanSheet
          visible={scanSheetVisible}
          onClose={() => setScanSheetVisible(false)}
          theme={theme}
          settings={settings}
          onOpenAiPackSettings={() => navigation.navigate('Settings')}
        />
      ) : null}

      {appTimersVisible ? (
        <AppTimersModal
          visible={appTimersVisible}
          onClose={() => setAppTimersVisible(false)}
          theme={theme}
        />
      ) : null}

      {focusToolsVisible ? (
        <FocusToolsModal
          visible={focusToolsVisible}
          initialTab={focusToolsTab}
          onClose={() => setFocusToolsVisible(false)}
          theme={theme}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: { flex: 1, paddingTop: 2 },
  greeting: { fontSize: 12.5, fontWeight: '500' },
  nameStreakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 1,
    flexWrap: 'wrap',
  },
  userName: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, flexShrink: 1 },
  streakPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  liveDate: { fontSize: 11.5, fontWeight: '700', marginTop: 3 },
  quoteBox: {
    marginTop: 10,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
  },
  quoteText: { fontSize: 11.5, fontStyle: 'italic', lineHeight: 16 },
  quickAddRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  slimPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  headerRight: { alignItems: 'flex-end', gap: 7 },
  topIconRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniCustomizeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  modeChipText: { fontSize: 11, fontWeight: '700' },
  presetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 5,
    maxWidth: 145,
  },
  presetText: { fontSize: 11.5, fontWeight: '600' },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  brandLogoSlot: {
    padding: 3,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  headerDivider: {
    height: 1,
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
    marginBottom: 9,
  },
  headerBlock: {
    gap: 8,
  },
  nameFullRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  userNameFull: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
    lineHeight: 26,
    flexShrink: 1,
  },
  metaPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  trackLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  activeTrackUpper: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.5, flexShrink: 1 },
  timerDigits: { fontSize: 32, fontWeight: '800', letterSpacing: 0.5, marginTop: 3 },
  timerSub: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  waterStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterAddPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', marginBottom: 10 },
  inlineBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  previewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  previewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  viewAll: { fontSize: 12, fontWeight: '700' },
  emptyPreview: { fontSize: 12, textAlign: 'center', paddingVertical: 8 },
  previewTaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    padding: 10,
    marginTop: 6,
    gap: 10,
    borderWidth: 1,
  },
  checkCircle: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
  previewTaskTitle: { fontSize: 13, fontWeight: '700' },
  miniStep: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderBannerHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 4,
  },
  remCheck: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.8 },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  heatmapCell: {
    width: '8.7%',
    aspectRatio: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  modalCard: { width: '100%', maxWidth: 360, borderRadius: 24, padding: 18, borderWidth: 1, gap: 10 },
  modalTitle: { fontSize: 17, fontWeight: '800', marginBottom: 2 },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  modalOptionText: { fontSize: 14, fontWeight: '700' },
  trackOptionLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  legendDot: { width: 9, height: 9, borderRadius: 4.5 },
  liveTopBanner: {
    position: 'absolute',
    top: 46,
    left: 16,
    right: 16,
    zIndex: 95,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    elevation: 22,
  },
  liveBottomSheet: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 10,
    zIndex: 95,
    borderRadius: 22,
    padding: 12,
    borderWidth: 1.5,
    gap: 8,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 24,
  },
  liveModePill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});
