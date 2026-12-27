import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  ImageBackground,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import ColorWheelPicker from '../components/ColorWheelPicker';
import CompanionMascot from '../components/CompanionMascot';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import NeuToggle from '../components/NeuToggle';
import { useApp, useTimerSeconds } from '../context/AppContext';
import {
  BASE_SURFACE_MODES,
  CARD_STYLES,
  COCKPIT_MODES,
  COLOR_THEMES,
  COMPANION_OPTIONS,
  DENSITY_MODES,
  THEME_COLLECTIONS,
  hexToRgba,
} from '../theme/tokens';
import { setWidgetNoteMapping } from '../db/database';
import {
  buildWidgetActiveFeed,
  formatDateYYYYMMDD,
  formatTimeHHMM,
} from '../services/taskWindowEngine';
import {
  WIDGET_ACCENT_PRESETS,
  WIDGET_OPACITY_PRESETS,
  WIDGET_RADIUS_PRESETS,
  computeSevenDayGrowthSeries,
  resolveModularWidgetPalette,
} from '../services/widgetBlocksService';
import {
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
} from '../widget/stickyPaperPresets';
import {
  DEFAULT_WIDGET_CONFIG,
  STICKY_SIZE_PRESETS,
  WIDGET_SURFACE_STYLES,
  WIDGET_TEMPLATES,
  buildWidgetSnapshot,
  pickPinnedStickyNote,
  pinAndroidWidget,
  refreshAllPinnedWidgetsFromDb,
  resolveFocusWidgetNameForSize,
} from '../widget/widgetBridge';

const STICKY_SWATCHES = STICKY_PAPER_COLORS.map((c) => c.hex);

const STICKY_TRANSPARENCIES = [
  { id: 'solid', label: 'Solid', alpha: 'FF' },
  { id: 'frosted', label: 'Frosted', alpha: 'D9' },
  { id: 'glass', label: 'Glass', alpha: 'B8' },
];

const STICKY_ROUNDNESS = [
  { id: 'sharp', label: 'Sharp', radius: 12 },
  { id: 'rounded', label: 'Rounded', radius: 20 },
  { id: 'pill', label: 'Pill', radius: 28 },
];

const SIZE_PREVIEW_MODES = [
  { id: '2x1', label: '2×1 Pill', provider: 'FocusWidgetPill' },
  { id: '4x2', label: '4×2 Compact', provider: 'FocusWidgetCompact' },
  { id: '4x3', label: '4×3 Full', provider: 'FocusWidgetFull' },
];

const MODULAR_BLOCK_TOGGLES = [
  { key: 'showTasks', label: 'Tasks, Routines & Reminders (✕ / ✓)' },
  { key: 'showRing', label: 'Goal Progress Ring' },
  { key: 'showSmiley', label: 'Reactive Smiley Companion (😊 / ❤️ / 😢)' },
  { key: 'showExam', label: 'Exam Countdown & Readiness %' },
  { key: 'showGraph', label: '7-Day Focus Growth Graph' },
  { key: 'showTimer', label: 'Live Timer Readout' },
  { key: 'showStreak', label: 'Streak Flame Badge' },
  { key: 'showAddBtn', label: 'Floating + Add Dropdown Pill' },
];

function MiniRingPreview({ ratio = 0.53, color = '#FF5A36', trackBg = '#DCE2EC', size = 48, stroke = 5 }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size}>
      <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackBg} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={circ * (1 - Math.max(0, Math.min(1, ratio)))}
          fill="none"
        />
      </G>
    </Svg>
  );
}

function AnimatedSmileyPreview({ accent = '#FF5A36', mood = 'happy', companionId = 'study_book', state = 'idle', onTap }) {
  const caption = mood === 'heart' ? '❤️ Yay!' : mood === 'sad' ? '😢 Missed' : state === 'focus' ? '⚡ Focus' : '😊 Ready';
  const captionCol = mood === 'heart' ? '#E11D48' : mood === 'sad' ? '#0284C7' : '#64748B';

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onTap} style={{ alignItems: 'center' }}>
      <CompanionMascot
        companionId={companionId}
        mood={mood}
        state={state}
        accent={accent}
        size={44}
        showPulseRing={state === 'focus'}
        onPress={onTap}
      />
      <Text style={{ fontSize: 8.5, fontWeight: '800', color: captionCol, marginTop: -1 }}>
        {caption}
      </Text>
    </TouchableOpacity>
  );
}

function LiveGraphPreview({ graphInfo, accent = '#FF5A36', trackBg = '#CBD5E144', width = 128, height = 32 }) {
  const vals = Array.isArray(graphInfo?.values) && graphInfo.values.length >= 2
    ? graphInfo.values.map((v) => Number(v) || 0)
    : [14, 22, 18, 28, 32, 26, 38];
  const maxVal = Math.max(1, ...vals);
  const n = vals.length;
  const gap = 4;
  const barW = Math.max(6, Math.floor((width - gap * (n - 1)) / n));

  return (
    <Svg width={width} height={height}>
      {vals.map((val, idx) => {
        const x = idx * (barW + gap);
        const h = Math.max(5, Math.round((val / maxVal) * (height - 5)));
        return (
          <G key={`b-${idx}`}>
            <Rect x={x} y={3} width={barW} height={height - 3} rx={3} fill={trackBg} />
            <Rect
              x={x}
              y={height - h}
              width={barW}
              height={h}
              rx={3}
              fill={idx === n - 1 ? accent : `${accent.slice(0, 7)}88`}
            />
          </G>
        );
      })}
    </Svg>
  );
}

export default function WidgetStudioScreen({ navigation, route, widgetConfigMode = null }) {
  const insets = useSafeAreaInsets();
  const elapsedSeconds = useTimerSeconds();
  const {
    theme,
    themeModeSetting,
    effectiveBaseMode,
    cockpitMode,
    companionId,
    applyAppearanceSettings,
    settings,
    tasks,
    reminders,
    exams,
    workLogs,
    activeTimer,
    currentTimerTrack,
    activeRoutines,
    analytics,
    stickyNotes,
    todayLeisureMinutes,
    leisureCapMinutes,
    completeTaskById,
    markTaskAttendanceStatus,
    toggleReminderDone,
    saveSettingValue,
    registerTourTarget,
  } = useApp();

  const [studioTab, setStudioTab] = useState(
    widgetConfigMode ? 'widget' : route?.params?.initialTab === 'theme' ? 'theme' : 'widget'
  );

  useEffect(() => {
    if (!widgetConfigMode && route?.params?.initialTab) {
      setStudioTab(route.params.initialTab === 'theme' ? 'theme' : 'widget');
    }
  }, [route?.params?.initialTab, widgetConfigMode]);

  const [templateId, setTemplateId] = useState(settings.widget_template_id || 'classic');
  const [shapeId, setShapeId] = useState(settings.widget_shape || 'card_4x3');
  const [surfaceStyle, setSurfaceStyle] = useState(() => {
    const raw = settings.widget_surface_style || 'minimal_ivory';
    const valid = [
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
    ];
    if (valid.includes(raw)) return raw;
    if (raw === 'dark') return 'frosted_obsidian';
    if (raw === 'light') return 'minimal_ivory';
    return 'minimal_ivory';
  });
  const [previewEmptyMode, setPreviewEmptyMode] = useState(false);
  const [bgPhotoUri, setBgPhotoUri] = useState(settings.widget_bg_photo_uri || '');
  const [bgOverlayMode, setBgOverlayMode] = useState(settings.widget_bg_overlay_mode || 'dark');
  const [bgOverlayOpacity, setBgOverlayOpacity] = useState(() => {
    const v = Number(settings.widget_bg_overlay_opacity);
    return Number.isFinite(v) && v >= 0.2 && v <= 0.85 ? v : 0.52;
  });

  const [previewSize, setPreviewSize] = useState(() => {
    if (settings.widget_shape === 'pill_oneui') return '2x1';
    if (settings.widget_shape === 'compact_4x2') return '4x2';
    return '4x3';
  });
  const [selectedStickyNoteId, setSelectedStickyNoteId] = useState(null);
  const [previewMood, setPreviewMood] = useState(settings.smiley_mood || 'happy');
  const [toastBanner, setToastBanner] = useState('');

  const sliderWidthRef = useRef(220);

  const [config, setConfig] = useState(() => {
    try {
      return { ...DEFAULT_WIDGET_CONFIG, ...JSON.parse(settings.widget_config_json || '{}') };
    } catch {
      return { ...DEFAULT_WIDGET_CONFIG };
    }
  });

  const [stickyStyle, setStickyStyle] = useState(() => {
    try {
      return {
        color: '#FEF08A',
        fontStyle: 'bold',
        size: 'medium',
        sizePreset: 'small_2x2',
        transparency: 'frosted',
        roundness: 'rounded',
        paperStyle: 'curled',
        ...JSON.parse(settings.sticky_widget_style_json || '{}'),
      };
    } catch {
      return {
        color: '#FEF08A',
        fontStyle: 'bold',
        size: 'medium',
        sizePreset: 'small_2x2',
        transparency: 'frosted',
        roundness: 'rounded',
        paperStyle: 'curled',
      };
    }
  });

  useEffect(() => {
    if (['happy', 'heart', 'sad'].includes(settings.smiley_mood)) {
      setPreviewMood(settings.smiley_mood);
    }
  }, [settings.smiley_mood]);

  const showToast = (msg) => {
    setToastBanner(msg);
    if (Platform.OS === 'android') {
      try {
        ToastAndroid.show(msg, ToastAndroid.SHORT);
      } catch {
        // ignore
      }
    }
    setTimeout(() => setToastBanner(''), 2400);
  };

  // Smooth 20%–85% Overlay Opacity Slider Responder
  const updateOverlayFromX = (locX) => {
    const w = Math.max(1, sliderWidthRef.current);
    const ratio = Math.max(0, Math.min(1, locX / w));
    const mapped = Number((0.2 + ratio * 0.65).toFixed(2));
    setBgOverlayOpacity(mapped);
  };

  const overlaySliderResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => updateOverlayFromX(e.nativeEvent.locationX),
        onPanResponderMove: (e) => updateOverlayFromX(e.nativeEvent.locationX),
      }),
    []
  );

  const handlePickCustomPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Photo Permission Needed', 'Allow gallery access to pick a custom widget background photo.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.72,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;

      let finalUri = res.assets[0].uri;
      if (FileSystem.documentDirectory) {
        const dest = `${FileSystem.documentDirectory}widget_bg_${Date.now()}.jpg`;
        try {
          await FileSystem.copyAsync({ from: finalUri, to: dest });
          finalUri = dest;
        } catch {
          // keep original local URI if copy skipped
        }
      }
      setBgPhotoUri(finalUri);
      setSurfaceStyle('custom_photo');
      showToast('Photo background loaded!');
    } catch (err) {
      Alert.alert('Photo Error', err?.message || 'Could not pick photo.');
    }
  };

  const handleClearCustomPhoto = () => {
    setBgPhotoUri('');
    if (surfaceStyle === 'custom_photo') {
      setSurfaceStyle('frosted');
    }
  };

  const accent = (config.customAccent || theme.accent || '#FF5A36').slice(0, 7);
  const opacityVal = Number.isFinite(Number(config.opacity)) ? Number(config.opacity) : 0.86;
  const radiusVal = Number(config.cornerRadius) || 26;
  const usePhotoPreview = surfaceStyle === 'custom_photo' && Boolean(bgPhotoUri);

  const previewPalette = resolveModularWidgetPalette({
    surfaceStyle: usePhotoPreview ? 'custom_photo' : surfaceStyle,
    isDark: theme.isDark,
    opacity: opacityVal,
    accentColor: accent,
    photoOverlayMode: bgOverlayMode,
    photoOverlayOpacity: bgOverlayOpacity,
  });

  const now = new Date();
  const liveFeed = buildWidgetActiveFeed(
    tasks,
    reminders,
    formatDateYYYYMMDD(now),
    formatTimeHHMM(now)
  );

  const growthData = computeSevenDayGrowthSeries(workLogs, tasks, now);
  const primaryExam = exams[0] || null;

  const stickyAlpha =
    STICKY_TRANSPARENCIES.find((t) => t.id === stickyStyle.transparency)?.alpha || 'D9';
  const stickyRadius =
    STICKY_ROUNDNESS.find((r) => r.id === stickyStyle.roundness)?.radius || 20;

  const renderConfiguredNativeWidget = () => {
    if (!widgetConfigMode?.renderWidget || !widgetConfigMode?.widgetInfo) return;
    const { widgetInfo, renderWidget } = widgetConfigMode;
    const w = Number(widgetInfo.width) || 0;
    const h = Number(widgetInfo.height) || 0;
    try {
      if (widgetInfo.widgetName === 'StickyNoteWidget') {
        // eslint-disable-next-line global-require
        const { StickyNoteWidget } = require('../widget/StickyNoteWidget');
        const chosen =
          (selectedStickyNoteId != null
            ? stickyNotes.find((n) => Number(n.id) === Number(selectedStickyNoteId))
            : null) || pickPinnedStickyNote(stickyNotes);
        renderWidget(
          <StickyNoteWidget
            note={chosen}
            isDark={theme.isDark}
            stickyStyle={stickyStyle}
            widgetWidth={w}
            widgetHeight={h}
          />
        );
      } else {
        // eslint-disable-next-line global-require
        const { FocusDashboardWidget } = require('../widget/FocusDashboardWidget');
        const snapshot = buildWidgetSnapshot({
          activeTimer,
          activeTrack: currentTimerTrack,
          monthlyProgress: analytics.monthlyPrimaryProgress,
          widgetFeedItems: liveFeed,
          todayLeisureMinutes,
          leisureCapMinutes,
          focusModeEnabled: settings.focus_mode_enabled === 'true',
          elapsedSeconds,
          isDark: theme.isDark,
          accentColor: accent,
          templateId,
          widgetShape: shapeId,
          surfaceStyle,
          widgetConfig: config,
          streakDays: analytics.streakDays || 0,
          pinnedStickyNote: pickPinnedStickyNote(stickyNotes),
          growthData,
          companionId,
          smileyMood: previewMood,
          primaryExam,
          bgPhotoUri,
          bgOverlayMode,
          bgOverlayOpacity,
        });
        renderWidget(
          <FocusDashboardWidget snapshot={snapshot} widgetWidth={w} widgetHeight={h} />
        );
      }
    } catch (err) {
      console.warn('Config widget render skipped:', err?.message);
    }
  };

  const persistStudioSettingsToSqlite = async () => {
    await saveSettingValue('widget_surface_style', surfaceStyle);
    await saveSettingValue('widget_template_id', templateId);
    await saveSettingValue('widget_shape', shapeId);
    await saveSettingValue('widget_config_json', JSON.stringify(config));
    await saveSettingValue('sticky_widget_style_json', JSON.stringify(stickyStyle));
    await saveSettingValue('smiley_mood', previewMood);
    await saveSettingValue('widget_bg_photo_uri', bgPhotoUri);
    await saveSettingValue('widget_bg_overlay_mode', bgOverlayMode);
    await saveSettingValue('widget_bg_overlay_opacity', String(bgOverlayOpacity));
  };

  const handleBackPress = async () => {
    if (widgetConfigMode) {
      await persistStudioSettingsToSqlite();
      await refreshAllPinnedWidgetsFromDb();
      renderConfiguredNativeWidget();
      widgetConfigMode.setResult?.('ok');
      return;
    }
    navigation?.goBack?.();
  };

  const handleApplyAndRefresh = async () => {
    await persistStudioSettingsToSqlite();
    if (selectedStickyNoteId != null) {
      if (widgetConfigMode?.widgetInfo?.widgetId != null) {
        await setWidgetNoteMapping(widgetConfigMode.widgetInfo.widgetId, selectedStickyNoteId).catch(() => {});
      } else {
        await saveSettingValue('pending_pin_sticky_note_id', String(selectedStickyNoteId));
      }
    }
    await refreshAllPinnedWidgetsFromDb();
    showToast('Widget updated!');

    if (widgetConfigMode) {
      renderConfiguredNativeWidget();
      widgetConfigMode.setResult?.('ok');
    }
  };

  const handlePinExactProvider = async (exactProviderName) => {
    await persistStudioSettingsToSqlite();
    if (exactProviderName === 'StickyNoteWidget' && selectedStickyNoteId != null) {
      await saveSettingValue('pending_pin_sticky_note_id', String(selectedStickyNoteId));
    }
    await refreshAllPinnedWidgetsFromDb();
    const res = await pinAndroidWidget(exactProviderName);
    if (!res.pinned) {
      Alert.alert(
        'Add Widget to Home Screen',
        `1. Long-press your phone's home screen\n2. Tap Widgets → AMG Focus Flow\n3. Drag ${exactProviderName === 'FocusWidgetPill' ? '2×1 Pill' : exactProviderName === 'FocusWidgetCompact' ? '4×2 Compact' : exactProviderName === 'StickyNoteWidget' ? '2×2 Sticky Note' : '4×3 Full Dashboard'} onto your home screen.`
      );
    }
  };

  const handleSelectPreviewSize = (sizeId) => {
    setPreviewSize(sizeId);
    if (sizeId === '2x1') setShapeId('pill_oneui');
    else if (sizeId === '4x2') setShapeId('compact_4x2');
    else setShapeId('card_4x3');
  };

  const selectedFocusProvider = resolveFocusWidgetNameForSize(previewSize);

  const [hiddenDemoIds, setHiddenDemoIds] = useState({});
  const sampleFeed =
    liveFeed.length > 0
      ? liveFeed
      : [
          { id: 'demo-1', badge: '🔁', dueTime: '05:00', title: 'Morning focus routine', demo: true },
          { id: 'demo-2', badge: '📅', dueTime: '11:00', title: 'Syllabus revision block', demo: true },
        ].filter((d) => !hiddenDemoIds[d.id]);

  const handlePreviewComplete = async (item) => {
    setPreviewMood('heart');
    await saveSettingValue('smiley_mood', 'heart');
    if (item.demo) {
      setHiddenDemoIds((p) => ({ ...p, [item.id]: true }));
      return;
    }
    if (String(item.id).startsWith('rem_')) {
      await toggleReminderDone(Number(String(item.id).slice(4)), true);
    } else {
      await completeTaskById(Number(item.id));
    }
    await refreshAllPinnedWidgetsFromDb();
  };

  const handlePreviewMiss = async (item) => {
    setPreviewMood('sad');
    await saveSettingValue('smiley_mood', 'sad');
    if (item.demo) {
      setHiddenDemoIds((p) => ({ ...p, [item.id]: true }));
      return;
    }
    if (!String(item.id).startsWith('rem_')) {
      await markTaskAttendanceStatus(Number(item.id), 'ABSENT');
    }
    await refreshAllPinnedWidgetsFromDb();
  };

  const primaryProg = analytics.monthlyPrimaryProgress;
  const trackName = (currentTimerTrack?.name || 'Focus Block').toUpperCase();
  const isTimerRunning = Boolean(activeTimer);
  const sliderPct = Math.max(0, Math.min(1, (bgOverlayOpacity - 0.2) / 0.65));

  const renderPreviewCardInner = () => (
    <View
      style={{
        backgroundColor: previewPalette.bg,
        borderRadius: previewSize === '2x1' ? 999 : radiusVal,
        borderWidth: 1,
        borderColor: previewPalette.border,
        padding: previewSize === '2x1' ? 10 : 13,
        width: '100%',
      }}
    >
      {previewSize === '2x1' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 5 }}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={{ fontSize: 9.5, fontWeight: '800', color: accent }} numberOfLines={1}>
              {sampleFeed[0] ? `${sampleFeed[0].badge} ${sampleFeed[0].title}` : trackName}
            </Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: previewPalette.textMain }}>
              {isTimerRunning ? '01:15' : `${primaryProg.loggedHours}h`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <AnimatedSmileyPreview
              accent={accent}
              mood={previewMood}
              companionId={companionId}
              state={isTimerRunning ? 'focus' : 'idle'}
              onTap={() => setPreviewMood((m) => (m === 'happy' ? 'heart' : m === 'heart' ? 'sad' : 'happy'))}
            />
            <View style={[styles.playPreview, { backgroundColor: accent }]}>
              <Ionicons name={isTimerRunning ? 'pause' : 'play'} size={13} color="#FFFFFF" />
            </View>
            {config.showAddBtn !== false ? (
              <View style={[styles.addPillPreview, { backgroundColor: accent }]}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>+ Add</Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: previewPalette.textMain }} numberOfLines={1}>
                {trackName} {config.showStreak ? `· 🔥 ${analytics.streakDays}d` : ''}
              </Text>
              {config.showTimer ? (
                <Text style={{ fontSize: 10, fontWeight: '700', color: accent }}>
                  {isTimerRunning ? '01:15:22 · Active' : '00:00:00 · Ready'}
                </Text>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {previewSize === '4x2' && config.showSmiley ? (
                <AnimatedSmileyPreview
                  accent={accent}
                  mood={previewMood}
                  companionId={companionId}
                  state={isTimerRunning ? 'focus' : 'idle'}
                  onTap={() => setPreviewMood((m) => (m === 'happy' ? 'heart' : m === 'heart' ? 'sad' : 'happy'))}
                />
              ) : null}
              <View style={[styles.playPreview, { width: 30, height: 30, borderRadius: 15, backgroundColor: accent }]}>
                <Ionicons name={isTimerRunning ? 'pause' : 'play'} size={12} color="#FFFFFF" />
              </View>
              {config.showAddBtn !== false ? (
                <View style={[styles.addPillPreview, { backgroundColor: accent }]}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>+ Add</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: previewSize === '4x3' ? 8 : 2 }}>
            {config.showRing ? (
              <View
                style={{
                  width: 74,
                  alignItems: 'center',
                  backgroundColor: previewPalette.cardBg,
                  borderRadius: 15,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: previewPalette.border,
                }}
              >
                <MiniRingPreview
                  ratio={primaryProg.ratio || 0.52}
                  color={accent}
                  trackBg={previewPalette.ringTrack}
                  size={44}
                  stroke={5}
                />
                <Text style={{ fontSize: 9, fontWeight: '800', color: previewPalette.textMain, marginTop: 2 }}>
                  {primaryProg.loggedHours}/{primaryProg.targetHours}h
                </Text>
              </View>
            ) : null}

            {config.showTasks ? (
              <View style={{ flex: 1, gap: 5 }}>
                {previewEmptyMode || sampleFeed.length === 0 ? (
                  <View
                    style={{
                      backgroundColor: previewPalette.cardBg,
                      borderRadius: 12,
                      paddingHorizontal: 9,
                      paddingVertical: 8,
                      borderWidth: 1,
                      borderColor: previewPalette.border,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: previewPalette.textMain }}>
                      Fresh day — ready to shine!
                    </Text>
                    <Text style={{ fontSize: 9, color: previewPalette.textMuted, marginTop: 1, marginBottom: 6 }}>
                      Plan your Top 3 or start a sprint
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <View style={{ backgroundColor: accent, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
                        <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFFFFF' }}>+ Add Task</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setHiddenDemoIds({});
                          setPreviewEmptyMode(false);
                        }}
                        style={{
                          backgroundColor: previewPalette.recessedBg,
                          borderRadius: 999,
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                          borderWidth: 1,
                          borderColor: previewPalette.border,
                        }}
                      >
                        <Text style={{ fontSize: 9, fontWeight: '800', color: previewPalette.textMain }}>
                          ▶ Start 25m
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  sampleFeed.slice(0, 2).map((item) => (
                    <View
                      key={item.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: previewPalette.recessedBg,
                        borderRadius: 10,
                        paddingHorizontal: 6,
                        paddingVertical: 4,
                        borderWidth: 1,
                        borderColor: previewPalette.border,
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => handlePreviewMiss(item)}
                        style={{
                          width: 19,
                          height: 19,
                          borderRadius: 10,
                          backgroundColor: 'rgba(239,68,68,0.16)',
                          borderWidth: 1,
                          borderColor: '#EF4444',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 9, fontWeight: '800', color: '#EF4444' }}>✕</Text>
                      </TouchableOpacity>

                      <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '700', color: previewPalette.textMain, flex: 1 }}>
                        {item.badge} {item.dueTime ? `${item.dueTime} ` : ''}{item.title}
                      </Text>

                      <TouchableOpacity
                        onPress={() => handlePreviewComplete(item)}
                        style={{
                          width: 19,
                          height: 19,
                          borderRadius: 10,
                          backgroundColor: '#10B981',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFFFFF' }}>✓</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            ) : null}
          </View>

          {previewSize === '4x3' && (config.showSmiley || config.showGraph || (config.showExam && primaryExam)) ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {config.showSmiley ? (
                <View
                  style={{
                    backgroundColor: previewPalette.cardBg,
                    borderRadius: 15,
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderWidth: 1,
                    borderColor: previewPalette.border,
                  }}
                >
                  <AnimatedSmileyPreview
                    accent={accent}
                    mood={previewMood}
                    companionId={companionId}
                    state={isTimerRunning ? 'focus' : 'idle'}
                    onTap={() => setPreviewMood((m) => (m === 'happy' ? 'heart' : m === 'heart' ? 'sad' : 'happy'))}
                  />
                </View>
              ) : null}

              {config.showExam && primaryExam ? (
                <View
                  style={{
                    flex: 1,
                    backgroundColor: previewPalette.cardBg,
                    borderRadius: 15,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: previewPalette.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                    <Text numberOfLines={1} style={{ fontSize: 9.5, fontWeight: '800', color: previewPalette.textMain, flex: 1 }}>
                      🎓 {primaryExam.title}
                    </Text>
                    <Text style={{ fontSize: 9, fontWeight: '800', color: accent }}>
                      {primaryExam.daysLeft <= 0 ? 'Today' : `${primaryExam.daysLeft}d`} · {primaryExam.readinessPct}%
                    </Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: previewPalette.recessedBg, overflow: 'hidden' }}>
                    <View style={{ height: '100%', width: `${Math.max(5, primaryExam.readinessPct)}%`, backgroundColor: '#10B981' }} />
                  </View>
                </View>
              ) : config.showGraph ? (
                <View
                  style={{
                    flex: 1,
                    backgroundColor: previewPalette.cardBg,
                    borderRadius: 15,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderWidth: 1,
                    borderColor: previewPalette.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
                    <Text style={{ fontSize: 8.5, fontWeight: '800', color: previewPalette.textMuted }}>
                      {growthData.title}
                    </Text>
                    <Text style={{ fontSize: 8.5, fontWeight: '800', color: accent }}>
                      {growthData.primaryValue} ({growthData.deltaLabel})
                    </Text>
                  </View>
                  <LiveGraphPreview
                    graphInfo={growthData}
                    accent={accent}
                    trackBg={previewPalette.ringTrack}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(28, insets.bottom + 24) }]}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBackPress}
            style={[styles.backBtn, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}
          >
            <Ionicons name="chevron-back" size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.title, { color: theme.text }]}>
              {widgetConfigMode ? 'Widget Studio' : 'Theme & Widget Studio'}
            </Text>
            <Text style={{ fontSize: 11, color: theme.textMuted }}>
              {widgetConfigMode
                ? 'Tap Save to place/update your widget'
                : 'Unified App Theme Kit, Cockpit Modes & Home-Screen Widgets'}
            </Text>
          </View>
          {widgetConfigMode ? (
            <TouchableOpacity
              onPress={handleApplyAndRefresh}
              style={{
                backgroundColor: accent,
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>Done</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!widgetConfigMode ? (
          <NeuRecessed theme={theme} radius={999} padding={4} style={{ flexDirection: 'row', marginBottom: 14 }}>
            {[
              { id: 'theme', label: 'App Theme Kit', icon: 'color-palette-outline' },
              { id: 'widget', label: 'Home-Screen Widgets', icon: 'grid-outline' },
            ].map((tb) => {
              const active = studioTab === tb.id;
              return (
                <TouchableOpacity
                  key={tb.id}
                  onPress={() => setStudioTab(tb.id)}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 9,
                    borderRadius: 999,
                    backgroundColor: active ? theme.accent : 'transparent',
                  }}
                >
                  <Ionicons name={tb.icon} size={14} color={active ? '#FFFFFF' : theme.textMuted} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : theme.textMuted }}>
                    {tb.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </NeuRecessed>
        ) : null}

        {toastBanner ? (
          <View style={styles.toastBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#10B981' }}>{toastBanner}</Text>
          </View>
        ) : null}

        {studioTab === 'theme' && !widgetConfigMode ? (
          <View style={{ gap: 12 }}>
            {/* 0. Action-Reactive Animated Companion Picker (Vector SVG, Zero Images) */}
            <NeuCard theme={theme} radius={20} padding={14}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
                Interactive Action Companion (Live Vector)
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 10 }}>
                Moves & reacts live to your focus timer, completed tasks, hydration & breaks — inside Home & Widgets.
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {COMPANION_OPTIONS.map((comp) => {
                  const sel = companionId === comp.key;
                  return (
                    <TouchableOpacity
                      key={comp.key}
                      activeOpacity={0.85}
                      onPress={() => {
                        applyAppearanceSettings({
                          companion_id: comp.key,
                          color_theme: comp.defaultTheme,
                        });
                        showToast(`${comp.name} activated + matched theme!`);
                      }}
                      style={{
                        width: '23%',
                        minWidth: 72,
                        flexGrow: 1,
                        alignItems: 'center',
                        paddingVertical: 8,
                        paddingHorizontal: 4,
                        borderRadius: 15,
                        backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                        borderWidth: sel ? 1.8 : 1,
                        borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                      }}
                    >
                      <CompanionMascot
                        companionId={comp.key}
                        state={sel ? 'focus' : 'idle'}
                        accent={theme.accent}
                        size={44}
                        showPulseRing={sel}
                      />
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 9.5,
                          fontWeight: '800',
                          color: sel ? theme.accent : theme.text,
                          marginTop: 3,
                        }}
                      >
                        {comp.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </NeuCard>

            {/* 1. Base Surface (Auto / Pearl White / Obsidian Dark / AMOLED Pitch Black) */}
            <NeuCard theme={theme} radius={20} padding={14}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>1. Base Surface & OLED Battery</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {BASE_SURFACE_MODES.map((bm) => {
                  const sel = themeModeSetting === bm.key;
                  return (
                    <TouchableOpacity
                      key={bm.key}
                      onPress={() => applyAppearanceSettings({ theme_mode: bm.key })}
                      style={[
                        styles.shapeChip,
                        {
                          width: '48%',
                          flexDirection: 'row',
                          justifyContent: 'center',
                          gap: 6,
                          paddingVertical: 10,
                          backgroundColor: sel ? theme.accent : theme.trackBg,
                          borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                        },
                      ]}
                    >
                      <Ionicons name={bm.icon} size={14} color={sel ? '#FFFFFF' : theme.accent} />
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                        {bm.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </NeuCard>

            {/* 2. Theme Collections (14 Palettes across 3 Curated Collections) + 60fps Color Wheel */}
            <NeuCard theme={theme} radius={20} padding={14}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
                2. Theme Collections (14 Palettes) & Wheel
              </Text>
              {THEME_COLLECTIONS.map((colName) => {
                const items = COLOR_THEMES.filter((c) => c.collection === colName);
                return (
                  <View key={colName} style={{ marginBottom: 10 }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: theme.accent, letterSpacing: 0.7, marginBottom: 6 }}>
                      {colName.toUpperCase()} COLLECTION
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                      {items.map((ct) => {
                        const sw = effectiveBaseMode === 'light' ? ct.light : ct.dark;
                        const sel = settings.color_theme === ct.key;
                        return (
                          <TouchableOpacity
                            key={ct.key}
                            onPress={() => applyAppearanceSettings({ color_theme: ct.key })}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: 10,
                              paddingVertical: 6.5,
                              borderRadius: 999,
                              backgroundColor: sel ? hexToRgba(sw, 0.22) : theme.trackBg,
                              borderWidth: 1.5,
                              borderColor: sel ? sw : theme.accentBorderRecessed,
                            }}
                          >
                            <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: sw }} />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>{ct.name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}

              <ColorWheelPicker
                size={152}
                color={settings.custom_accent_hex || theme.accent}
                theme={theme}
                onColorChange={(hex) =>
                  applyAppearanceSettings({
                    color_theme: 'custom',
                    custom_accent_hex: hex,
                  })
                }
              />
            </NeuCard>

            {/* 3. Home Cockpit Workflow Mode */}
            <NeuCard theme={theme} radius={20} padding={14}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
                3. Home Cockpit Workflow
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 10 }}>
                Tailors your Home Dashboard priority order & visual calmness with zero RAM overhead.
              </Text>
              <View style={{ gap: 8 }}>
                {COCKPIT_MODES.map((cm) => {
                  const sel = cockpitMode === cm.key;
                  return (
                    <TouchableOpacity
                      key={cm.key}
                      onPress={() => {
                        saveSettingValue('cockpit_mode', cm.key);
                        showToast(`${cm.name} active`);
                      }}
                      style={[
                        styles.tplRow,
                        {
                          backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                          borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                        },
                      ]}
                    >
                      <View style={[styles.sizeTag, { backgroundColor: sel ? theme.accent : theme.surfaceElevated, paddingHorizontal: 9, paddingVertical: 7 }]}>
                        <Ionicons name={cm.icon} size={16} color={sel ? '#FFFFFF' : theme.accent} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>{cm.name}</Text>
                        <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 1 }}>{cm.subtitle}</Text>
                      </View>
                      <Ionicons
                        name={sel ? 'checkmark-circle' : 'ellipse-outline'}
                        size={19}
                        color={sel ? theme.accent : theme.textSoft}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </NeuCard>

            {/* 4. Card Feel & Spacing Density */}
            <NeuCard theme={theme} radius={20} padding={14}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>4. Card Feel & Spacing Density</Text>
              <Text style={[styles.subLabel, { color: theme.textMuted }]}>Card Elevation Style</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {CARD_STYLES.map((cs) => {
                  const sel = (settings.home_card_style || 'neumorphic') === cs.key;
                  return (
                    <TouchableOpacity
                      key={cs.key}
                      onPress={() => applyAppearanceSettings({ home_card_style: cs.key })}
                      style={[
                        styles.shapeChip,
                        {
                          flex: 1,
                          backgroundColor: sel ? theme.accent : theme.trackBg,
                          borderColor: sel ? theme.accent : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }} numberOfLines={1}>
                        {cs.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.subLabel, { color: theme.textMuted }]}>Layout Density</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {DENSITY_MODES.map((dm) => {
                  const sel = (settings.home_density || 'spacious') === dm.key;
                  return (
                    <TouchableOpacity
                      key={dm.key}
                      onPress={() => applyAppearanceSettings({ home_density: dm.key })}
                      style={[
                        styles.shapeChip,
                        {
                          flex: 1,
                          backgroundColor: sel ? theme.accent : theme.trackBg,
                          borderColor: sel ? theme.accent : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                        {dm.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </NeuCard>
          </View>
        ) : (
          <>

        {/* Live Interactive Wallpaper Preview Stage */}
        <View
          ref={(el) => registerTourTarget('studio_preview', el)}
          collapsable={false}
          style={[
            styles.previewStage,
            {
              backgroundColor: theme.isDark ? '#0B1120' : '#CBD5E1',
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <Text style={[styles.previewTag, { color: theme.isDark ? '#94A3B8' : '#334155' }]}>
            LIVE PREVIEW · {previewSize.toUpperCase()} · {surfaceStyle.replace('_', ' ').toUpperCase()}
          </Text>

          <View style={styles.sizeSwitcherRow}>
            {SIZE_PREVIEW_MODES.map((m) => {
              const sel = previewSize === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => handleSelectPreviewSize(m.id)}
                  style={[
                    styles.sizeSwitchPill,
                    { backgroundColor: sel ? accent : 'rgba(255, 255, 255, 0.24)' },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '800',
                      color: sel ? '#FFFFFF' : theme.isDark ? '#E2E8F0' : '#0F172A',
                    }}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {usePhotoPreview ? (
            <ImageBackground
              source={{ uri: bgPhotoUri }}
              imageStyle={{ borderRadius: previewSize === '2x1' ? 999 : radiusVal }}
              style={[styles.previewFrame, { width: '100%', borderRadius: previewSize === '2x1' ? 999 : radiusVal, overflow: 'hidden' }]}
            >
              {renderPreviewCardInner()}
            </ImageBackground>
          ) : (
            <View style={[styles.previewFrame, { width: '100%', borderRadius: previewSize === '2x1' ? 999 : radiusVal }]}>
              {renderPreviewCardInner()}
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <TouchableOpacity
              onPress={() => setPreviewEmptyMode((v) => !v)}
              style={{
                backgroundColor: previewEmptyMode ? accent : 'rgba(255,255,255,0.22)',
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
              }}
            >
              <Text
                style={{
                  fontSize: 9.5,
                  fontWeight: '800',
                  color: previewEmptyMode ? '#FFFFFF' : theme.isDark ? '#E2E8F0' : '#0F172A',
                }}
              >
                {previewEmptyMode ? 'Showing Empty State' : 'Preview Empty State'}
              </Text>
            </TouchableOpacity>
            <Text style={{ fontSize: 9.5, fontWeight: '700', color: theme.isDark ? '#94A3B8' : '#334155' }}>
              Tap ✓ ❤️ or ✕ 😢
            </Text>
          </View>
        </View>

        {/* Pin & Refresh Home-Screen Widgets */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Pin & Refresh Home-Screen Widgets</Text>

          <NeuButton
            label={widgetConfigMode ? 'Save & Update Widget' : 'Apply & Refresh All Live Widgets'}
            variant="coral"
            theme={theme}
            onPress={handleApplyAndRefresh}
            style={{ marginBottom: 10 }}
          />

          {!widgetConfigMode ? (
            <>
              <NeuButton
                size="sm"
                theme={theme}
                onPress={() => handlePinExactProvider(selectedFocusProvider)}
                style={{ marginBottom: 8 }}
              >
                <Ionicons name="add-circle" size={16} color={theme.accent} />
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                  Pin Selected Size ({previewSize === '2x1' ? '2×1 Pill' : previewSize === '4x2' ? '4×2 Compact' : '4×3 Full'})
                </Text>
              </NeuButton>

              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => handlePinExactProvider('FocusWidgetPill')}
                  style={[styles.quickPinBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.text }}>+ 2×1 Pill</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handlePinExactProvider('FocusWidgetCompact')}
                  style={[styles.quickPinBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.text }}>+ 4×2 Card</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handlePinExactProvider('FocusWidgetFull')}
                  style={[styles.quickPinBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.text }}>+ 4×3 Full</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : null}
        </NeuCard>

        {/* 12 Premium Mix-and-Match Widget Designs (Default: Notebook Ivory) */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
            12 Premium Widget Designs (Tap to Pair & Customize)
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 10 }}>
            Starts with Notebook Ivory by default. Tap any card to preview + pair its companion — then customize freely below!
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {WIDGET_SURFACE_STYLES.map((st) => {
              const sel = surfaceStyle === st.id;
              const miniPal = resolveModularWidgetPalette({
                surfaceStyle: st.id === 'custom_photo' ? 'frosted_obsidian' : st.id,
                isDark: theme.isDark,
                opacity: 0.96,
                accentColor: st.accent || accent,
              });
              return (
                <TouchableOpacity
                  key={st.id}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (st.id === 'custom_photo' && !bgPhotoUri) {
                      handlePickCustomPhoto();
                      return;
                    }
                    setSurfaceStyle(st.id);
                    if (st.companion) {
                      saveSettingValue('companion_id', st.companion);
                    }
                    if (st.accent && st.id !== 'custom_photo') {
                      setConfig((p) => ({ ...p, customAccent: st.accent }));
                    }
                    showToast(`${st.label} preview active`);
                  }}
                  style={{
                    width: '48%',
                    flexGrow: 1,
                    borderRadius: 15,
                    padding: 9,
                    backgroundColor: miniPal.bg,
                    borderWidth: sel ? 2.2 : 1,
                    borderColor: sel ? accent : miniPal.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <CompanionMascot
                    companionId={st.companion || companionId}
                    accent={st.accent || accent}
                    state={sel ? 'focus' : 'idle'}
                    size={30}
                  />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '800', color: miniPal.textMain }}>
                      {st.label}
                    </Text>
                    <Text style={{ fontSize: 9, fontWeight: '700', color: st.accent || miniPal.textMuted }}>
                      {st.badge || 'Theme'}{sel ? ' · Active' : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Custom Photo Gallery Picker + Dark/Light Overlay Opacity Slider (20%–85%) */}
          <View style={{ backgroundColor: theme.trackBg, borderRadius: 16, padding: 12, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                  Custom Photo Background
                </Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                  {bgPhotoUri ? 'Gallery photo active · adjust legibility overlay below' : 'Pick any photo from your phone gallery'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={handlePickCustomPhoto}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    backgroundColor: theme.accent,
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 999,
                  }}
                >
                  <Ionicons name="image-outline" size={13} color="#FFFFFF" />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>
                    {bgPhotoUri ? 'Change' : 'Pick Photo'}
                  </Text>
                </TouchableOpacity>
                {bgPhotoUri ? (
                  <TouchableOpacity
                    onPress={handleClearCustomPhoto}
                    style={{
                      backgroundColor: 'rgba(239,68,68,0.14)',
                      paddingHorizontal: 9,
                      paddingVertical: 7,
                      borderRadius: 999,
                    }}
                  >
                    <Ionicons name="trash-outline" size={13} color="#EF4444" />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            {/* Dark / Light Overlay Tint + 20%–85% Opacity Slider */}
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {[
                { id: 'dark', label: 'Dark Scrim Overlay' },
                { id: 'light', label: 'Light Frost Overlay' },
              ].map((ov) => {
                const sel = bgOverlayMode === ov.id;
                return (
                  <TouchableOpacity
                    key={ov.id}
                    onPress={() => setBgOverlayMode(ov.id)}
                    style={{
                      flex: 1,
                      paddingVertical: 6,
                      borderRadius: 10,
                      alignItems: 'center',
                      backgroundColor: sel ? theme.accent : theme.surfaceElevated,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {ov.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
                Overlay Legibility Opacity (20% – 85%)
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                {Math.round(bgOverlayOpacity * 100)}%
              </Text>
            </View>
            <View
              onLayout={(e) => {
                sliderWidthRef.current = e.nativeEvent.layout.width;
              }}
              {...overlaySliderResponder.panHandlers}
              style={{ height: 26, justifyContent: 'center', position: 'relative' }}
            >
              <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 10, width: '100%' }}>
                <View
                  style={{
                    height: '100%',
                    width: `${Math.round(sliderPct * 100)}%`,
                    backgroundColor: theme.accent,
                    borderRadius: 999,
                  }}
                />
              </NeuRecessed>
            </View>
          </View>

          {surfaceStyle !== 'custom_photo' ? (
            <>
              <Text style={[styles.subLabel, { color: theme.textMuted }]}>Surface Opacity</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {WIDGET_OPACITY_PRESETS.map((op) => {
                  const sel = Math.abs(opacityVal - op.value) < 0.04;
                  return (
                    <TouchableOpacity
                      key={op.id}
                      onPress={() => setConfig((p) => ({ ...p, opacity: op.value }))}
                      style={[
                        styles.shapeChip,
                        {
                          flex: 1,
                          backgroundColor: sel ? theme.accent : theme.trackBg,
                          borderColor: sel ? theme.accent : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                        {op.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Corner Radius</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {WIDGET_RADIUS_PRESETS.map((rd) => {
              const sel = Number(config.cornerRadius || 26) === rd.value;
              return (
                <TouchableOpacity
                  key={rd.id}
                  onPress={() => setConfig((p) => ({ ...p, cornerRadius: rd.value }))}
                  style={[
                    styles.shapeChip,
                    {
                      flex: 1,
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {rd.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Widget Accent Color</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
            {WIDGET_ACCENT_PRESETS.map((ac) => {
              const swatchHex = ac.hex || theme.accent;
              const sel = (config.customAccent || '') === ac.hex;
              return (
                <TouchableOpacity
                  key={ac.id}
                  onPress={() => setConfig((p) => ({ ...p, customAccent: ac.hex }))}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    borderRadius: 999,
                    backgroundColor: sel ? swatchHex : theme.trackBg,
                    borderWidth: 1,
                    borderColor: sel ? swatchHex : theme.accentBorderRecessed,
                  }}
                >
                  <View
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 6,
                      backgroundColor: sel ? '#FFFFFF' : swatchHex,
                    }}
                  />
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {ac.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        {/* Modular Widget Blocks */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Modular Widget Blocks</Text>
          {MODULAR_BLOCK_TOGGLES.map((item) => (
            <View key={item.key} style={styles.toggleRow}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text, flex: 1, paddingRight: 8 }}>
                {item.label}
              </Text>
              <NeuToggle
                value={config[item.key] !== false}
                onValueChange={() =>
                  setConfig((prev) => ({
                    ...prev,
                    [item.key]: prev[item.key] === false,
                  }))
                }
                theme={theme}
                width={50}
                height={26}
              />
            </View>
          ))}
        </NeuCard>

        {/* 4x3 Widget Template Preset (ONLY for Android Home-Screen Widget) */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>4×3 Home-Screen Widget Template</Text>
          <View style={{ gap: 7 }}>
            {WIDGET_TEMPLATES.map((tpl) => {
              const sel = templateId === tpl.id;
              return (
                <TouchableOpacity
                  key={tpl.id}
                  onPress={() => setTemplateId(tpl.id)}
                  style={[
                    styles.tplRow,
                    {
                      backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <View style={[styles.sizeTag, { backgroundColor: sel ? theme.accent : theme.surfaceElevated }]}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                      {tpl.size}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>{tpl.name}</Text>
                    <Text style={{ fontSize: 10.5, color: theme.textMuted }}>{tpl.subtitle}</Text>
                  </View>
                  <Ionicons
                    name={sel ? 'checkmark-circle' : 'ellipse-outline'}
                    size={18}
                    color={sel ? theme.accent : theme.textSoft}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        {/* Sticky Note Widget Style & Size */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 14 }}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Sticky Note Widget & Size</Text>

          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            {!widgetConfigMode && navigation?.navigate ? (
              <NeuButton
                variant="coral"
                size="sm"
                theme={theme}
                onPress={() => navigation.navigate('StickyNotes')}
                style={{ flex: 1.1 }}
              >
                <Ionicons name="add-circle-outline" size={15} color="#FFFFFF" />
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
                  + Add Sticky Note
                </Text>
              </NeuButton>
            ) : null}

            {!widgetConfigMode ? (
              <NeuButton
                size="sm"
                theme={theme}
                onPress={() => handlePinExactProvider('StickyNoteWidget')}
                style={{ flex: 1 }}
              >
                <Ionicons name="pin" size={14} color={theme.accent} />
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                  Pin Sticky Note
                </Text>
              </NeuButton>
            ) : null}
          </View>

          <View
            style={{
              backgroundColor: `${stickyStyle.color}${stickyAlpha}`,
              borderRadius: stickyRadius,
              padding: 10,
              marginBottom: 12,
              borderWidth: 1,
              borderColor: 'rgba(15, 23, 42, 0.12)',
            }}
          >
            <Text style={{ fontSize: 9, fontWeight: '800', color: '#1E293B', marginBottom: 2 }}>
              📌 PINNED PAPER PREVIEW ({(stickyStyle.sizePreset || 'small_2x2').replace('_', ' ').toUpperCase()})
            </Text>
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#1E293B' }}>
              ✓ Tear off & stick multiple notes anywhere
            </Text>
          </View>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Sticky Note Size</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {STICKY_SIZE_PRESETS.map((sz) => {
              const sel = (stickyStyle.sizePreset || 'small_2x2') === sz.id;
              return (
                <TouchableOpacity
                  key={sz.id}
                  onPress={() =>
                    setStickyStyle((p) => ({
                      ...p,
                      sizePreset: sz.id,
                      size: sz.fontSize,
                    }))
                  }
                  style={[
                    styles.shapeChip,
                    {
                      flex: 1,
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {sz.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Paper Style</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {STICKY_PAPER_STYLES.map((ps) => {
                const sel = (stickyStyle.paperStyle || 'curled') === ps.id;
                return (
                  <TouchableOpacity
                    key={ps.id}
                    onPress={() => setStickyStyle((p) => ({ ...p, paperStyle: ps.id }))}
                    style={[
                      styles.shapeChip,
                      {
                        backgroundColor: sel ? theme.accent : theme.trackBg,
                        borderColor: sel ? theme.accent : 'transparent',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                      {ps.short}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Paper Color</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {STICKY_SWATCHES.map((hex) => (
              <TouchableOpacity
                key={hex}
                onPress={() => setStickyStyle((p) => ({ ...p, color: hex }))}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: hex,
                  borderWidth: stickyStyle.color === hex ? 2.5 : 1,
                  borderColor: stickyStyle.color === hex ? theme.accent : 'rgba(0,0,0,0.15)',
                }}
              />
            ))}
          </View>
        </NeuCard>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingTop: 10 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: { fontSize: 22, fontWeight: '800' },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  previewStage: {
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: 14,
  },
  previewTag: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  sizeSwitcherRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  sizeSwitchPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  previewFrame: {
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  playPreview: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPillPreview: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  quickPinBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  subLabel: { fontSize: 11, fontWeight: '700', marginBottom: 6 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shapeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  tplRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  sizeTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
});
