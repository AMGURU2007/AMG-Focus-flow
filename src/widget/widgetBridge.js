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
import { getDailyWish } from '../utils/wishesEngine';
import { buildTheme } from '../theme/tokens';
import { devBus } from '../dev/devBus';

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
  { id: 'minimal_ivory', label: 'Notebook Ivory', companion: 'study_book', accent: '#FF5A36', badge: 'Default' },
  { id: 'peacock_royal', label: 'Peacock Royal', companion: 'peacock', accent: '#2DD4BF', badge: 'Signature' },
  { id: 'saraswati_gold', label: 'Saraswati Gold', companion: 'saraswati', accent: '#D97706', badge: 'Heritage' },
  { id: 'vrindavan_flute', label: 'Vrindavan Flute', companion: 'krishna', accent: '#60A5FA', badge: 'Heritage' },
  { id: 'vel_saffron', label: 'Vel Saffron', companion: 'murugan', accent: '#FB923C', badge: 'Heritage' },
  { id: 'frosted_obsidian', label: 'Frosted Obsidian', companion: 'focus_owl', accent: '#818CF8', badge: 'Dark' },
  { id: 'aurora_violet', label: 'Aurora Violet', companion: 'focus_owl', accent: '#A78BFA', badge: 'New' },
  { id: 'sakura_silk', label: 'Sakura Silk', companion: 'zen_lotus', accent: '#EC4899', badge: 'New' },
  { id: 'exam_focus', label: 'Exam Focus', companion: 'study_book', accent: '#10B981', badge: 'Study' },
  { id: 'glass_aura', label: 'Glass Aura', companion: 'smiley', accent: '#38BDF8', badge: 'Glass' },
  { id: 'pastel_calm', label: 'Pastel Calm', companion: 'zen_lotus', accent: '#34D399', badge: 'Calm' },
  { id: 'custom_photo', label: 'Custom Photo', companion: 'smiley', accent: '#FF5A36', badge: 'Photo' },
];

export const WIDGET_COLOR_PATTERNS = [
  { id: 'solid', label: 'Clean', tint: 'rgba(255,255,255,0)', band: 'rgba(255,255,255,0)', swatch: '#E2E8F0' },
  { id: 'coral_sunset', label: 'Sunset', tint: 'rgba(255,90,54,0.16)', band: 'rgba(245,158,11,0.18)', swatch: '#FF5A36' },
  { id: 'peacock_aurora', label: 'Peacock', tint: 'rgba(13,148,136,0.22)', band: 'rgba(37,99,235,0.2)', swatch: '#0D9488' },
  { id: 'emerald_mist', label: 'Forest', tint: 'rgba(16,185,129,0.2)', band: 'rgba(52,211,153,0.14)', swatch: '#10B981' },
  { id: 'royal_gold', label: 'Gold', tint: 'rgba(217,119,6,0.18)', band: 'rgba(251,191,36,0.18)', swatch: '#D97706' },
  { id: 'sakura_glow', label: 'Sakura', tint: 'rgba(236,72,153,0.18)', band: 'rgba(249,168,212,0.2)', swatch: '#EC4899' },
  { id: 'ocean_glass', label: 'Ocean', tint: 'rgba(14,165,233,0.2)', band: 'rgba(56,189,248,0.15)', swatch: '#0EA5E9' },
  { id: 'midnight_indigo', label: 'Indigo', tint: 'rgba(99,102,241,0.22)', band: 'rgba(167,139,250,0.2)', swatch: '#6366F1' },
];

export const WIDGET_CUSTOM_SIZES = [
  { id: 'mini', label: 'Mini', widthPct: 72, heightDp: 90, previewSize: '2x1' },
  { id: 'compact', label: 'Compact', widthPct: 92, heightDp: 145, previewSize: '4x2' },
  { id: 'standard', label: 'Standard', widthPct: 100, heightDp: 205, previewSize: '4x3' },
  { id: 'tall', label: 'Tall', widthPct: 100, heightDp: 255, previewSize: '4x3' },
  { id: 'max', label: 'Max', widthPct: 100, heightDp: 300, previewSize: '4x3' },
];

export const WIDGET_ICON_SHAPES = [
  { id: 'squircle', label: 'Squircle', radius: 13 },
  { id: 'circle', label: 'Circle', radius: 999 },
  { id: 'rounded', label: 'Rounded', radius: 9 },
  { id: 'square', label: 'Square', radius: 3 },
];

export const WIDGET_ICON_SIZES = [
  { id: 'sm', label: 'Small', dp: 34 },
  { id: 'md', label: 'Medium', dp: 44 },
  { id: 'lg', label: 'Large', dp: 54 },
];

export const WIDGET_TICKER_MODES = [
  { id: 'single', label: '1-Line' },
  { id: 'wrap', label: '2-Line Wrap' },
  { id: 'daily_quote', label: 'Daily Quote' },
];

export const DAILY_WIDGET_QUOTES = [
  'Focus deeply today • Small wins build mastery • Keep your streak glowing',
  'Consistency beats intensity • Finish your Top 3 before nightfall',
  'Quiet mind, sharp work • Every minute of focus compounds',
  'Turn distractions into discipline • Your future self thanks you',
  'One calm sprint at a time • Progress over perfection',
  'Show up strong today • Momentum loves action',
  'Protect your attention • Build something meaningful',
];

export const WIDGET_LAYOUT_PRESETS = [
  {
    id: 'classic_bento',
    label: 'Classic Bento',
    subtitle: 'Ring+Tasks mid • Icon+Graph bottom',
    blockOrder: ['header', 'main', 'footer', 'ticker'],
    swapMiddleLR: false,
    swapBottomLR: false,
  },
  {
    id: 'icon_hero_top',
    label: 'Icon Hero Top',
    subtitle: 'Icon+Graph above • Ring+Tasks below',
    blockOrder: ['header', 'footer', 'main', 'ticker'],
    swapMiddleLR: false,
    swapBottomLR: false,
  },
  {
    id: 'ring_bottom',
    label: 'Tasks Top · Ring Low',
    subtitle: 'Tasks right • Ring+Icon swapped low',
    blockOrder: ['header', 'main', 'footer', 'ticker'],
    swapMiddleLR: true,
    swapBottomLR: true,
  },
  {
    id: 'ticker_top',
    label: 'Banner Top',
    subtitle: 'Motivation strip right above header',
    blockOrder: ['ticker', 'header', 'main', 'footer'],
    swapMiddleLR: false,
    swapBottomLR: false,
  },
];

export const WIDGET_COLOR_HARMONIES = [
  {
    id: 'saraswati_cream',
    label: 'Saraswati Cream',
    colors: {
      bg: '#FFFDF7',
      cardBg: '#FFFFFF',
      accent: '#D97706',
      textMain: '#422006',
      textMuted: '#92400E',
      ringFill: '#D97706',
      ringTrack: '#FDE68A',
      graphBar: '#F59E0B',
      border: '#D9770666',
      tickerBg: '#FEF3C7',
      tickerText: '#92400E',
    },
  },
  {
    id: 'peacock_aurora',
    label: 'Peacock Aurora',
    colors: {
      bg: '#0C2836',
      cardBg: '#123D50',
      accent: '#2DD4BF',
      textMain: '#F0FDFA',
      textMuted: '#99F6E4',
      ringFill: '#2DD4BF',
      ringTrack: '#2DD4BF33',
      graphBar: '#14B8A6',
      border: '#2DD4BF66',
      tickerBg: '#081D27',
      tickerText: '#5EEAD4',
    },
  },
  {
    id: 'midnight_velvet',
    label: 'Midnight Velvet',
    colors: {
      bg: '#131320',
      cardBg: '#1E1D33',
      accent: '#A78BFA',
      textMain: '#F5F3FF',
      textMuted: '#C4B5FD',
      ringFill: '#A78BFA',
      ringTrack: '#A78BFA33',
      graphBar: '#8B5CF6',
      border: '#A78BFA66',
      tickerBg: '#0C0B16',
      tickerText: '#DDD6FE',
    },
  },
  {
    id: 'sakura_pearl',
    label: 'Sakura Pearl',
    colors: {
      bg: '#FFF5F8',
      cardBg: '#FFFFFF',
      accent: '#EC4899',
      textMain: '#500724',
      textMuted: '#9D174D',
      ringFill: '#EC4899',
      ringTrack: '#FBCFE8',
      graphBar: '#F472B6',
      border: '#F472B666',
      tickerBg: '#FCE7F3',
      tickerText: '#9D174D',
    },
  },
  {
    id: 'emerald_focus',
    label: 'Emerald Focus',
    colors: {
      bg: '#0B1D1A',
      cardBg: '#122E29',
      accent: '#10B981',
      textMain: '#ECFDF5',
      textMuted: '#6EE7B7',
      ringFill: '#10B981',
      ringTrack: '#10B98133',
      graphBar: '#34D399',
      border: '#10B98166',
      tickerBg: '#071412',
      tickerText: '#6EE7B7',
    },
  },
  {
    id: 'minimal_graphite',
    label: 'Minimal Graphite',
    colors: {
      bg: '#181A20',
      cardBg: '#232730',
      accent: '#FF5A36',
      textMain: '#F8FAFC',
      textMuted: '#94A3B8',
      ringFill: '#FF5A36',
      ringTrack: '#FFFFFF24',
      graphBar: '#FF7857',
      border: '#FFFFFF26',
      tickerBg: '#111318',
      tickerText: '#FED7AA',
    },
  },
];

export const DEFAULT_WIDGET_BLOCK_ORDER = ['header', 'main', 'footer', 'ticker'];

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
  showVoiceMic: true,
  showStickyBtn: true,
  showTicker: true,
  showWishes: true,
  showStickyNote: false,
  tickerMode: 'single', // 'single' | 'wrap' | 'daily_quote' | 'daily_wish'
  tickerText: 'Focus deeply today • Small wins build mastery • Keep your streak glowing',
  colorPattern: 'solid',
  customWidthPct: 100,
  customWidthDp: 0, // optional numeric dp display/override
  customHeightDp: 205,
  innerPaddingDp: 8,
  fontScalePct: 100,
  blockOrder: DEFAULT_WIDGET_BLOCK_ORDER,
  layoutPreset: 'classic_bento',
  swapMiddleLR: false,
  swapBottomLR: false,
  customWidgetIconUri: '',
  iconShape: 'squircle', // 'squircle' | 'circle' | 'rounded' | 'square'
  iconSizeDp: 44, // 34 | 44 | 54
  iconBorderRing: true,
  showIconCaption: true,
  iconCaption: '',
  proColors: {}, // optional per-element overrides
  opacity: 0.92,
  cornerRadius: 24,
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

function normalizeSurfaceId(surfaceStyle = 'minimal_ivory', isDark = false) {
  const raw = String(surfaceStyle || 'minimal_ivory').toLowerCase();
  if (
    [
      'minimal_ivory',
      'peacock_royal',
      'saraswati_gold',
      'vrindavan_flute',
      'vel_saffron',
      'aurora_violet',
      'sakura_silk',
      'frosted',
      'frosted_obsidian',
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
  if (raw === 'dark') return 'frosted_obsidian';
  if (raw === 'light') return 'minimal_ivory';
  if (raw === 'neumorphic' || raw === 'minimal') return isDark ? 'frosted_obsidian' : 'minimal_ivory';
  return 'minimal_ivory';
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
  surfaceStyle = 'minimal_ivory',
  widgetConfig = DEFAULT_WIDGET_CONFIG,
  streakDays = 0,
  pinnedStickyNote = null,
  growthData = null,
  smileyState = null,
  companionId = 'study_book',
  smileyMood = 'happy',
  primaryExam = null,
  bgPhotoUri = '',
  bgOverlayMode = 'dark',
  bgOverlayOpacity = 0.52,
  dailyWish = null,
  showWishes = true,
  audienceMode = 'hybrid',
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
    companionId: String(companionId || 'study_book'),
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
    dailyWish:
      dailyWish ||
      getDailyWish(new Date(), {}),
    showWishes: showWishes !== false && mergedCfg.showWishes !== false,
    audienceMode: String(audienceMode || 'hybrid'),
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
  devBus.emit('widget.refresh', { names: ALL_REGISTERED_WIDGET_NAMES, reason: 'db' });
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
        surfaceStyle: settings.widget_surface_style || 'minimal_ivory',
        widgetConfig,
        streakDays: analytics.streakDays || 0,
        pinnedStickyNote: pickPinnedStickyNote(stickyNotes),
        growthData,
        smileyState,
        companionId: settings.companion_id || 'study_book',
        smileyMood: settings.smiley_mood || smileyState?.mood || 'happy',
        primaryExam: exams[0] || null,
        bgPhotoUri: settings.widget_bg_photo_uri || '',
        bgOverlayMode: settings.widget_bg_overlay_mode || 'dark',
        bgOverlayOpacity: Number(settings.widget_bg_overlay_opacity || 0.52),
        showWishes: settings.show_wishes !== 'false',
        audienceMode: settings.audience_mode || 'hybrid',
        dailyWish: getDailyWish(now, {
          country: settings.user_country || 'India',
          state: settings.user_state || 'Tamil Nadu',
          birthdayMMDD: settings.user_birthday_mmdd || '',
          anniversaryMMDD: settings.user_anniversary_mmdd || '',
          userName: settings.user_name || '',
        }),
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
