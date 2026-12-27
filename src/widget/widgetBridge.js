/**
 * AMG Focus Flow — Live Android Home-Screen Widget Bridge
 * Supports exact-size Focus widget providers (`FocusWidgetPill` 2×1, `FocusWidgetCompact` 4×2,
 * `FocusWidgetFull` 4×3) + `StickyNoteWidget` (2×2 / 3×2 / 4×2), dual native pinning fallback,
 * and full 4-provider `requestWidgetUpdate` refresh from SQLite.
 */
import React from 'react';
import { Platform, TurboModuleRegistry } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import {
  getActiveTimer,
  getAllSettings,
  getAllTasks,
  getAllWorkLogs,
  getExamsWithTopics,
  getReminders,
  getStickyNoteIdForWidget,
  getStickyNotes,
  getTracks,
  initDatabase,
} from '../db/database';
import {
  buildWidgetActiveFeed,
  computeDashboardAnalytics,
  formatDateYYYYMMDD,
  formatTimeHHMM,
} from '../services/taskWindowEngine';
import { requestNativePinWidget } from '../services/usageStatsService';
import {
  computeSevenDayGrowthSeries,
  getSmileyWidgetState,
} from '../services/widgetBlocksService';
import { buildTheme } from '../theme/tokens';

export const FOCUS_WIDGET_NAMES = [
  'FocusWidgetPill',
  'FocusWidgetCompact',
  'FocusWidgetFull',
];

export const ALL_REGISTERED_WIDGET_NAMES = [
  'FocusWidgetPill',
  'FocusWidgetCompact',
  'FocusWidgetFull',
  'StickyNoteWidget',
];

export const FOCUS_WIDGET_FALLBACK_DIMS = {
  FocusWidgetPill: { width: 180, height: 72 },
  FocusWidgetCompact: { width: 300, height: 145 },
  FocusWidgetFull: { width: 320, height: 235 },
  FocusDashboardWidget: { width: 320, height: 235 },
};

export function resolveFocusWidgetNameForSize(sizeOrShape = '4x3') {
  const key = String(sizeOrShape || '4x3').toLowerCase();
  if (key === '1x1' || key === '2x1' || key === 'pill_oneui' || key === 'focuswidgetpill') {
    return 'FocusWidgetPill';
  }
  if (key === '4x2' || key === 'compact_4x2' || key === '2x2' || key === 'square_2x2' || key === 'focuswidgetcompact') {
    return 'FocusWidgetCompact';
  }
  return 'FocusWidgetFull';
}

export const WIDGET_TEMPLATES = [
  {
    id: 'classic',
    name: 'Modular Focus Hub',
    size: '4×3',
    subtitle: 'Tasks, routines, reminders (✕ / ✓), smiley, graph & + Add',
  },
  {
    id: 'checklist',
    name: 'Routines & Reminders',
    size: '4×2',
    subtitle: 'Active tasks, meetings & daily routines with ✕ / ✓ & Smiley',
  },
  {
    id: 'deep_focus',
    name: 'Deep Timer & Mascot',
    size: '4×2',
    subtitle: 'Large live timer, reactive Smiley Companion, streak & + Add',
  },
  {
    id: 'split_note',
    name: 'Focus + Sticky Split',
    size: '4×3',
    subtitle: 'Left timer & tasks (✕ / ✓); right pinned paper note & + Add',
  },
];

export const WIDGET_SHAPES = [
  { id: 'pill_oneui', label: '2×1 Pill', radius: 48, provider: 'FocusWidgetPill' },
  { id: 'compact_4x2', label: '4×2 Compact', radius: 24, provider: 'FocusWidgetCompact' },
  { id: 'card_4x3', label: '4×3 Full', radius: 26, provider: 'FocusWidgetFull' },
];

export const STICKY_SIZE_PRESETS = [
  { id: 'small_2x2', label: 'Small 2×2', width: 190, height: 124, fontSize: 'small' },
  { id: 'medium_3x2', label: 'Medium 3×2', width: 260, height: 158, fontSize: 'medium' },
  { id: 'large_4x2', label: 'Large 4×2', width: 320, height: 196, fontSize: 'large' },
];

export const WIDGET_SURFACE_STYLES = [
  { id: 'frosted', label: 'Frosted Glass' },
  { id: 'frosted_obsidian', label: 'Frosted Obsidian' },
  { id: 'minimal_ivory', label: 'Minimal Ivory' },
  { id: 'glass_aura', label: 'Glassmorphism Aura' },
  { id: 'exam_focus', label: 'Exam Focus Card' },
  { id: 'pastel_calm', label: 'Pastel Calm' },
  { id: 'matte_slate', label: 'Matte Slate' },
  { id: 'paper_grain', label: 'Soft Paper Grain' },
  { id: 'custom_photo', label: 'Custom Photo' },
];

export const DEFAULT_WIDGET_CONFIG = {
  showTimer: true,
  showRing: true,
  showTasks: true,
  showSmiley: true,
  showGraph: true,
  showExam: true,
  showScreenTime: false,
  showStreak: true,
  showAddBtn: true,
  showStickyBtn: true,
  opacity: 0.86,
  cornerRadius: 26,
  customAccent: '',
};

let latestWidgetSnapshot = null;

function getAndroidWidgetApi() {
  if (Platform.OS !== 'android') return null;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return null;
  try {
    const nativeWidget = TurboModuleRegistry.get('AndroidWidget');
    if (!nativeWidget) return null;
    // eslint-disable-next-line global-require
    return require('react-native-android-widget');
  } catch {
    return null;
  }
}

export function pickPinnedStickyNote(notes = []) {
  if (!Array.isArray(notes) || notes.length === 0) return null;
  const pinned = notes.filter((n) => Number(n.is_pinned) === 1);
  const pool = pinned.length > 0 ? pinned : notes;
  const sorted = [...pool].sort(
    (a, b) => (Number(b.created_at) || 0) - (Number(a.created_at) || 0)
  );
  return sorted[0] || null;
}

function normalizeSurfaceId(surfaceStyle = 'frosted', isDark = false) {
  const raw = String(surfaceStyle || 'frosted').toLowerCase();
  if (
    [
      'frosted',
      'frosted_obsidian',
      'minimal_ivory',
      'glass_aura',
      'exam_focus',
      'pastel_calm',
      'pastel',
      'matte_slate',
      'paper_grain',
      'custom_photo',
    ].includes(raw)
  ) {
    return raw;
  }
  if (raw === 'dark') return 'matte_slate';
  if (raw === 'light') return 'paper_grain';
  if (raw === 'neumorphic' || raw === 'minimal') return isDark ? 'matte_slate' : 'paper_grain';
  return 'frosted';
}

export function buildWidgetSnapshot({
  activeTimer,
  activeTrack,
  monthlyProgress,
  activeWindowTasks = [],
  widgetFeedItems = null,
  todayLeisureMinutes = 0,
  leisureCapMinutes = 45,
  focusModeEnabled = false,
  elapsedSeconds = 0,
  isDark = false,
  accentColor = '#FF5A36',
  templateId = 'classic',
  widgetShape = 'card_4x3',
  surfaceStyle = 'frosted',
  widgetConfig = DEFAULT_WIDGET_CONFIG,
  streakDays = 0,
  pinnedStickyNote = null,
  growthData = null,
  smileyState = null,
  smileyMood = 'happy',
  primaryExam = null,
  bgPhotoUri = '',
  bgOverlayMode = 'dark',
  bgOverlayOpacity = 0.52,
}) {
  const validIds = WIDGET_TEMPLATES.map((t) => t.id);
  const safeTemplate = validIds.includes(templateId) ? templateId : 'classic';
  const safeSurface = normalizeSurfaceId(surfaceStyle, isDark);
  const mergedCfg = { ...DEFAULT_WIDGET_CONFIG, ...(widgetConfig || {}) };
  const resolvedAccent = mergedCfg.customAccent || accentColor || '#FF5A36';
  const resolvedMood = ['happy', 'heart', 'sad'].includes(smileyMood)
    ? smileyMood
    : smileyState?.mood || 'happy';

  const sourceItems = Array.isArray(widgetFeedItems)
    ? widgetFeedItems
    : activeWindowTasks.map((t) => ({
        id: String(t.id),
        title: t.title,
        dueTime: t.due_time || t.from_time,
        badge: t.task_type === 'ROUTINE' ? '🔁' : '⚡',
        kind: t.task_type === 'ROUTINE' ? 'ROUTINE' : 'TASK',
        isCompleted: Number(t.is_completed) === 1,
      }));

  return {
    updatedAt: Date.now(),
    templateId: safeTemplate,
    widgetShape: widgetShape || 'card_4x3',
    surfaceStyle: safeSurface,
    widgetConfig: mergedCfg,
    isRunning: Boolean(activeTimer),
    elapsedSeconds,
    activeTrackName: activeTrack?.name || 'Focus Timer',
    activeTrackColor: mergedCfg.customAccent || activeTrack?.color_hex || resolvedAccent,
    monthlyLoggedHours: monthlyProgress?.loggedHours || '0.0',
    monthlyTargetHours: monthlyProgress?.targetHours || 80,
    monthlyRatio: monthlyProgress?.ratio || 0,
    streakDays: Math.max(0, Number(streakDays) || 0),
    smileyMood: resolvedMood,
    topTasks: sourceItems.slice(0, 4).map((item) => ({
      id: String(item.id),
      title: String(item.title || 'Task'),
      dueTime: item.dueTime || '',
      badge: item.badge || '⚡',
      kind: item.kind || 'TASK',
      isCompleted: Boolean(item.isCompleted),
    })),
    pinnedStickyNote: pinnedStickyNote
      ? {
          id: pinnedStickyNote.id,
          content: String(pinnedStickyNote.content || '').trim(),
          color: pinnedStickyNote.color || '#FEF08A',
          isDone: Number(pinnedStickyNote.is_done) === 1,
          size_preset: pinnedStickyNote.size_preset || 'small_2x2',
        }
      : null,
    growthData: growthData || null,
    primaryExam: primaryExam
      ? {
          id: primaryExam.id,
          title: String(primaryExam.title || 'Exam'),
          daysLeft: Number(primaryExam.daysLeft ?? 0),
          readinessPct: Math.max(0, Math.min(100, Number(primaryExam.readinessPct || 0))),
        }
      : null,
    bgPhotoUri: String(bgPhotoUri || ''),
    bgOverlayMode: bgOverlayMode === 'light' ? 'light' : 'dark',
    bgOverlayOpacity: Math.max(0.2, Math.min(0.85, Number(bgOverlayOpacity) || 0.52)),
    smileyState: smileyState || { mood: resolvedMood, eyeDir: 'right', heartUntilTs: 0 },
    leisureUsedMin: todayLeisureMinutes,
    leisureCapMin: leisureCapMinutes,
    focusModeEnabled: Boolean(focusModeEnabled),
    isDark: Boolean(isDark),
    accentColor: resolvedAccent,
  };
}

/**
 * Pins any of the 4 exact-size widget providers (`FocusWidgetPill`, `FocusWidgetCompact`,
 * `FocusWidgetFull`, `StickyNoteWidget`), falling back to our direct Activity ComponentName
 * pin method if `react-native-android-widget` returns false.
 */
export async function pinAndroidWidget(widgetName) {
  const exactProvider = ALL_REGISTERED_WIDGET_NAMES.includes(widgetName)
    ? widgetName
    : resolveFocusWidgetNameForSize(widgetName);

  try {
    const widgetApi = getAndroidWidgetApi();
    if (widgetApi && typeof widgetApi.requestPinWidget === 'function') {
      const accepted = await widgetApi.requestPinWidget({ widgetName: exactProvider });
      if (accepted) {
        return { supported: true, pinned: true, widgetName: exactProvider };
      }
    }
  } catch (err) {
    console.warn('Primary widget pin fallback triggered:', err?.message);
  }

  const nativeFallback = await requestNativePinWidget(exactProvider);
  if (nativeFallback.pinned) {
    return { supported: true, pinned: true, widgetName: exactProvider };
  }

  return {
    supported: nativeFallback.supported,
    pinned: false,
    widgetName: exactProvider,
  };
}

export async function syncWidgetSnapshot(payload) {
  try {
    latestWidgetSnapshot = buildWidgetSnapshot(payload || {});
    const widgetApi = getAndroidWidgetApi();
    if (!widgetApi || typeof widgetApi.requestWidgetUpdate !== 'function') {
      return { synced: false, phase: 2, snapshot: latestWidgetSnapshot };
    }
    // eslint-disable-next-line global-require
    const { FocusDashboardWidget } = require('./FocusDashboardWidget');

    await Promise.all(
      FOCUS_WIDGET_NAMES.map((name) => {
        const fb = FOCUS_WIDGET_FALLBACK_DIMS[name];
        return widgetApi
          .requestWidgetUpdate({
            widgetName: name,
            renderWidget: (info) => (
              <FocusDashboardWidget
                snapshot={latestWidgetSnapshot}
                widgetWidth={Number(info?.width) > 0 ? Number(info.width) : fb.width}
                widgetHeight={Number(info?.height) > 0 ? Number(info.height) : fb.height}
              />
            ),
            widgetNotFound: () => {},
          })
          .catch(() => {});
      })
    );

    return { synced: true, phase: 2, snapshot: latestWidgetSnapshot };
  } catch (err) {
    console.warn('Widget bridge skipped safely:', err?.message);
    return { synced: false, phase: 2, snapshot: latestWidgetSnapshot };
  }
}

export async function syncStickyNoteWidget(stickyNotes = [], theme = null, stickyStyle = null) {
  try {
    const widgetApi = getAndroidWidgetApi();
    if (!widgetApi || typeof widgetApi.requestWidgetUpdate !== 'function') {
      return { synced: false };
    }
    // eslint-disable-next-line global-require
    const { StickyNoteWidget } = require('./StickyNoteWidget');
    const noteList = Array.isArray(stickyNotes) ? stickyNotes : [];

    await widgetApi.requestWidgetUpdate({
      widgetName: 'StickyNoteWidget',
      renderWidget: async (info) => {
        let mappedNote = null;
        if (info?.widgetId != null) {
          try {
            const mappedId = await getStickyNoteIdForWidget(info.widgetId);
            if (mappedId != null) {
              mappedNote = noteList.find((n) => Number(n.id) === Number(mappedId)) || null;
            }
          } catch {
            mappedNote = null;
          }
        }
        const chosenNote = mappedNote || pickPinnedStickyNote(noteList);
        return (
          <StickyNoteWidget
            note={chosenNote}
            isDark={Boolean(theme?.isDark)}
            stickyStyle={stickyStyle}
            widgetWidth={info?.width}
            widgetHeight={info?.height}
          />
        );
      },
      widgetNotFound: () => {},
    });
    return { synced: true };
  } catch (err) {
    console.warn('Sticky widget bridge skipped safely:', err?.message);
    return { synced: false };
  }
}

/**
 * Reads freshly persisted SQLite settings, tasks, routines, reminders, sticky notes,
 * and `smiley_mood`, and immediately invokes `requestWidgetUpdate` on ALL 4 widget names:
 * `FocusWidgetPill`, `FocusWidgetCompact`, `FocusWidgetFull`, and `StickyNoteWidget`.
 */
export async function refreshAllPinnedWidgetsFromDb() {
  try {
    await initDatabase();
    const [settings, tracks, tasks, reminders, workLogs, activeTimer, stickyNotes, smileyState, exams] =
      await Promise.all([
        getAllSettings(),
        getTracks(false),
        getAllTasks(),
        getReminders(),
        getAllWorkLogs(),
        getActiveTimer(),
        getStickyNotes(),
        getSmileyWidgetState(),
        getExamsWithTopics(),
      ]);

    const now = new Date();
    const todayStr = formatDateYYYYMMDD(now);
    const currentTimeStr = formatTimeHHMM(now);
    const widgetFeedItems = buildWidgetActiveFeed(tasks, reminders, todayStr, currentTimeStr);
    const analytics = computeDashboardAnalytics(workLogs, tracks, settings, now, tasks);
    const growthData = computeSevenDayGrowthSeries(workLogs, tasks, now);

    const trackMap = {};
    tracks.forEach((t) => {
      trackMap[Number(t.id)] = t;
    });
    const activeTrack =
      (activeTimer && trackMap[Number(activeTimer.track_id)]) ||
      (settings.widget_primary_track && trackMap[Number(settings.widget_primary_track)]) ||
      tracks[0] ||
      null;

    const elapsedSeconds = activeTimer
      ? Math.max(0, Math.floor((Date.now() - Number(activeTimer.start_ts)) / 1000))
      : 0;

    const baseMode = settings.theme_mode === 'dark' ? 'dark' : 'light';
    const theme = buildTheme(baseMode, settings.color_theme || 'coral', {
      customAccentHex: settings.custom_accent_hex,
    });

    let widgetConfig = {};
    let stickyStyle = null;
    try {
      widgetConfig = JSON.parse(settings.widget_config_json || '{}');
    } catch {
      widgetConfig = {};
    }
    try {
      stickyStyle = JSON.parse(settings.sticky_widget_style_json || '{}');
    } catch {
      stickyStyle = null;
    }

    await Promise.all([
      syncWidgetSnapshot({
        activeTimer,
        activeTrack,
        monthlyProgress: analytics.monthlyPrimaryProgress,
        widgetFeedItems,
        todayLeisureMinutes: Math.max(0, Number(settings.leisure_today_minutes || 0)),
        leisureCapMinutes: Math.max(5, Number(settings.leisure_cap_min || 45)),
        focusModeEnabled: settings.focus_mode_enabled === 'true',
        elapsedSeconds,
        isDark: theme.isDark,
        accentColor: theme.accent,
        templateId: settings.widget_template_id || 'classic',
        widgetShape: settings.widget_shape || 'card_4x3',
        surfaceStyle: settings.widget_surface_style || 'frosted',
        widgetConfig,
        streakDays: analytics.streakDays || 0,
        pinnedStickyNote: pickPinnedStickyNote(stickyNotes),
        growthData,
        smileyState,
        smileyMood: settings.smiley_mood || smileyState?.mood || 'happy',
        primaryExam: exams[0] || null,
        bgPhotoUri: settings.widget_bg_photo_uri || '',
        bgOverlayMode: settings.widget_bg_overlay_mode || 'dark',
        bgOverlayOpacity: Number(settings.widget_bg_overlay_opacity || 0.52),
      }),
      syncStickyNoteWidget(stickyNotes, theme, stickyStyle),
    ]);

    return { refreshed: true, providers: ALL_REGISTERED_WIDGET_NAMES };
  } catch (err) {
    console.warn('refreshAllPinnedWidgetsFromDb warning:', err?.message);
    return { refreshed: false };
  }
}

export function getLatestWidgetSnapshot() {
  return latestWidgetSnapshot;
}
