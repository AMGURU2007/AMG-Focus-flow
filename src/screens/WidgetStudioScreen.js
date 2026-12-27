import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Image,
  ImageBackground,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import AppLogoIcon from '../components/AppLogoIcon';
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
  COMPANION_CATEGORIES,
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
  getPaperColorMeta,
} from '../widget/stickyPaperPresets';
import {
  DAILY_WIDGET_QUOTES,
  DEFAULT_WIDGET_BLOCK_ORDER,
  DEFAULT_WIDGET_CONFIG,
  STICKY_SIZE_PRESETS,
  WIDGET_COLOR_HARMONIES,
  WIDGET_COLOR_PATTERNS,
  WIDGET_CUSTOM_SIZES,
  WIDGET_ICON_SHAPES,
  WIDGET_ICON_SIZES,
  WIDGET_LAYOUT_PRESETS,
  WIDGET_SURFACE_STYLES,
  WIDGET_TEMPLATES,
  WIDGET_TICKER_MODES,
  buildWidgetSnapshot,
  pickPinnedStickyNote,
  pinAndroidWidget,
  refreshAllPinnedWidgetsFromDb,
  resolveFocusWidgetNameForSize,
} from '../widget/widgetBridge';

const PRO_COLOR_TARGETS = [
  { key: 'bg', label: 'Background' },
  { key: 'cardBg', label: 'Cards' },
  { key: 'accent', label: 'Accent' },
  { key: 'textMain', label: 'Main Text' },
  { key: 'textMuted', label: 'Subtext' },
  { key: 'ringFill', label: 'Ring Fill' },
  { key: 'ringTrack', label: 'Ring Track' },
  { key: 'graphBar', label: 'Graph Bars' },
  { key: 'border', label: 'Border' },
  { key: 'tickerBg', label: 'Ticker Bg' },
  { key: 'tickerText', label: 'Ticker Ink' },
];

const QUICK_PRO_SWATCHES = [
  '#FFFFFF', '#FFFDF7', '#FEF3C7', '#FCE7F3', '#E0F2FE', '#DCFCE7', '#EDE9FE',
  '#FF5A36', '#D97706', '#10B981', '#2DD4BF', '#3B82F6', '#8B5CF6', '#EC4899',
  '#181A20', '#0C2836', '#131320', '#0B1D1A', '#422006', '#0F172A', '#94A3B8',
];

const PRIMARY_STICKY_STYLES_STUDIO = STICKY_PAPER_STYLES.filter((s) =>
  ['executive', 'index_card', 'polaroid', 'dark_slate', 'pushpin'].includes(s.id)
);

const TICKER_PHRASE_PRESETS = [
  'Focus deeply today • Small wins build mastery • Keep your streak glowing',
  'One calm step at a time • Turn distractions into learning wins',
  'Your future self is watching • Build consistency over intensity',
  'Breathe, prioritize Top 3, and finish strong today!',
];

const BLOCK_LABELS = {
  header: 'Header, Timer & + Add',
  main: 'Progress Ring & Tasks',
  footer: 'Companion, Exam & Graph',
  ticker: 'Running Motivational Text',
};

function RunningTickerPreview({ text, accent, textColor, bgColor }) {
  const translateX = useRef(new Animated.Value(220)).current;
  useEffect(() => {
    translateX.setValue(220);
    const loop = Animated.loop(
      Animated.timing(translateX, {
        toValue: -420,
        duration: 11000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [text, translateX]);

  return (
    <View
      style={{
        overflow: 'hidden',
        backgroundColor: bgColor,
        borderRadius: 999,
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderWidth: 1,
        borderColor: hexToRgba(accent, 0.35),
      }}
    >
      <Animated.Text
        numberOfLines={1}
        style={{
          fontSize: 9.5,
          fontWeight: '800',
          color: textColor,
          width: 640,
          transform: [{ translateX }],
        }}
      >
        ✨ {text || TICKER_PHRASE_PRESETS[0]}   •   ✨ {text || TICKER_PHRASE_PRESETS[0]}
      </Animated.Text>
    </View>
  );
}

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

function MiniRingPreview({ ratio = 0.53, color = '#FF5A36', trackBg = '#DCE2EC', textColor = '#0F172A', size = 48, stroke = 5 }) {
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  const pct = Math.round(clamped * 100);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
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
            strokeDashoffset={circ * (1 - clamped)}
            fill="none"
          />
        </G>
      </Svg>
      <Text style={{ position: 'absolute', fontSize: Math.round(size * 0.25), fontWeight: '800', color: textColor }}>
        {pct}%
      </Text>
    </View>
  );
}

function AnimatedSmileyPreview({
  accent = '#FF5A36',
  mood = 'happy',
  companionId = 'study_book',
  customIconUri = '',
  iconShape = 'squircle',
  iconSizeDp = 42,
  iconBorderRing = true,
  showIconCaption = true,
  iconCaption = '',
  state = 'idle',
  mutedColor = '#64748B',
  onTap,
}) {
  const defaultCap = mood === 'heart' ? '❤️ Yay!' : mood === 'sad' ? '😢 Missed' : state === 'focus' ? '⚡ Focus' : '😊 Ready';
  const caption = String(iconCaption || '').trim() || defaultCap;
  const captionCol = mood === 'heart' ? '#E11D48' : mood === 'sad' ? '#0284C7' : mutedColor;
  const sz = Math.max(30, Math.min(54, Number(iconSizeDp) || 42));
  const rad = iconShape === 'circle' ? sz / 2 : WIDGET_ICON_SHAPES.find((s) => s.id === iconShape)?.radius ?? 13;

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onTap} style={{ alignItems: 'center' }}>
      <View
        style={{
          width: sz + (iconBorderRing ? 4 : 0),
          height: sz + (iconBorderRing ? 4 : 0),
          borderRadius: iconShape === 'circle' ? (sz + 4) / 2 : rad + 2,
          borderWidth: iconBorderRing ? 1.6 : 0,
          borderColor: accent,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {customIconUri ? (
          <Image
            source={{ uri: customIconUri }}
            resizeMode="cover"
            style={{ width: sz, height: sz, borderRadius: rad }}
          />
        ) : (
          <CompanionMascot
            companionId={companionId}
            mood={mood}
            state={state}
            accent={accent}
            size={sz}
            showPulseRing={false}
            onPress={onTap}
          />
        )}
      </View>
      {showIconCaption ? (
        <Text style={{ fontSize: 8.5, fontWeight: '800', color: captionCol, marginTop: 2 }}>
          {caption}
        </Text>
      ) : null}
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
  const [widgetIconCat, setWidgetIconCat] = useState('All');
  const [proColorTarget, setProColorTarget] = useState('bg');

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
        color: '#FEF3C7',
        fontStyle: 'clean',
        size: 'medium',
        sizePreset: 'small_2x2',
        transparency: 'solid',
        roundness: 'rounded',
        paperStyle: 'executive',
        ...JSON.parse(settings.sticky_widget_style_json || '{}'),
      };
    } catch {
      return {
        color: '#FEF3C7',
        fontStyle: 'clean',
        size: 'medium',
        sizePreset: 'small_2x2',
        transparency: 'solid',
        roundness: 'rounded',
        paperStyle: 'executive',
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

  // Optional custom image inside the Widget Companion Icon slot (strictly size-checked <= 500 KB!)
  const MAX_WIDGET_ICON_BYTES = 500 * 1024;
  const handlePickCustomWidgetIcon = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Photo Access Needed', 'Allow gallery access to choose a custom widget icon image.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      const asset = res.assets[0];
      const info = await FileSystem.getInfoAsync(asset.uri, { size: true });
      const sizeBytes = Number(info?.size || asset.fileSize || 0);
      if (sizeBytes > MAX_WIDGET_ICON_BYTES) {
        const kb = Math.round(sizeBytes / 1024);
        Alert.alert(
          'Image Too Large',
          `This image is ${kb} KB (max 500 KB to keep widget RAM & storage ultra-low). Please pick a smaller image or tighter crop.`
        );
        return;
      }
      const dest = `${FileSystem.documentDirectory}widget_icon_custom_${Date.now()}.jpg`;
      await FileSystem.copyAsync({ from: asset.uri, to: dest });
      setConfig((p) => ({ ...p, customWidgetIconUri: dest }));
      showToast(`Custom widget icon set (${Math.max(1, Math.round(sizeBytes / 1024))} KB)!`);
    } catch {
      Alert.alert('Image Not Suitable', 'Could not use that image. Try a standard JPG or PNG under 500 KB.');
    }
  };

  const handleRemoveCustomWidgetIcon = async () => {
    const oldUri = config.customWidgetIconUri;
    setConfig((p) => ({ ...p, customWidgetIconUri: '' }));
    if (oldUri) {
      await FileSystem.deleteAsync(oldUri, { idempotent: true }).catch(() => {});
    }
    showToast('Custom widget icon removed');
  };

  const proColors = config.proColors && typeof config.proColors === 'object' ? config.proColors : {};
  const accent = (proColors.accent || config.customAccent || theme.accent || '#FF5A36').slice(0, 7);
  const opacityVal = Number.isFinite(Number(config.opacity)) ? Number(config.opacity) : 0.92;
  const radiusVal = Math.max(14, Math.min(36, Number(config.cornerRadius) || 24));
  const innerPaddingVal = Math.max(6, Math.min(14, Number(config.innerPaddingDp) || 8));
  const fontScaleVal = Math.max(0.85, Math.min(1.18, (Number(config.fontScalePct) || 100) / 100));
  const usePhotoPreview = surfaceStyle === 'custom_photo' && Boolean(bgPhotoUri);

  const basePreviewPalette = resolveModularWidgetPalette({
    surfaceStyle: usePhotoPreview ? 'custom_photo' : surfaceStyle,
    isDark: theme.isDark,
    opacity: opacityVal,
    accentColor: accent,
    photoOverlayMode: bgOverlayMode,
    photoOverlayOpacity: bgOverlayOpacity,
  });

  const previewPalette = {
    ...basePreviewPalette,
    bg: proColors.bg || basePreviewPalette.bg,
    cardBg: proColors.cardBg || basePreviewPalette.cardBg,
    recessedBg: proColors.cardBg || basePreviewPalette.recessedBg,
    textMain: proColors.textMain || basePreviewPalette.textMain,
    textMuted: proColors.textMuted || basePreviewPalette.textMuted,
    ringFill: proColors.ringFill || accent,
    ringTrack: proColors.ringTrack || basePreviewPalette.ringTrack,
    graphBar: proColors.graphBar || accent,
    border: proColors.border || basePreviewPalette.border,
    tickerBg: proColors.tickerBg || basePreviewPalette.recessedBg,
    tickerText: proColors.tickerText || accent,
  };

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

  const activePattern =
    WIDGET_COLOR_PATTERNS.find((p) => p.id === (config.colorPattern || 'solid')) ||
    WIDGET_COLOR_PATTERNS[0];
  const blockOrder = useMemo(() => {
    const raw = Array.isArray(config.blockOrder) ? config.blockOrder : DEFAULT_WIDGET_BLOCK_ORDER;
    const valid = raw.filter((k) => DEFAULT_WIDGET_BLOCK_ORDER.includes(k));
    for (const k of DEFAULT_WIDGET_BLOCK_ORDER) {
      if (!valid.includes(k)) valid.push(k);
    }
    return valid;
  }, [config.blockOrder]);

  const moveBlock = (fromIdx, delta) => {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= blockOrder.length) return;
    const next = [...blockOrder];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setConfig((p) => ({ ...p, blockOrder: next }));
    showToast(`Moved ${BLOCK_LABELS[moved]}`);
  };

  const customWidthPct = Math.max(68, Math.min(100, Number(config.customWidthPct) || 100));
  const customHeightDp = Math.max(72, Math.min(310, Number(config.customHeightDp) || 200));

  const filteredWidgetCompanions =
    widgetIconCat === 'All'
      ? COMPANION_OPTIONS
      : COMPANION_OPTIONS.filter((c) => c.category === widgetIconCat);

  const iconShapeVal = config.iconShape || 'squircle';
  const iconSizeVal = Math.max(30, Math.min(54, Number(config.iconSizeDp) || 44));
  const iconBorderRingVal = config.iconBorderRing !== false;
  const showIconCaptionVal = config.showIconCaption !== false;
  const iconCaptionVal = String(config.iconCaption || '');
  const swapMiddleLR = Boolean(config.swapMiddleLR);
  const swapBottomLR = Boolean(config.swapBottomLR);
  const tickerModeVal = config.tickerMode || 'single';
  const resolvedPreviewTicker =
    tickerModeVal === 'daily_quote'
      ? DAILY_WIDGET_QUOTES[Math.floor(Date.now() / 86400000) % DAILY_WIDGET_QUOTES.length]
      : config.tickerText || TICKER_PHRASE_PRESETS[0];

  const renderHeaderBlock = () => (
    <View key="blk-header" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 6 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accent, marginRight: 6 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 10.5 * fontScaleVal, fontWeight: '800', color: previewPalette.textMain }} numberOfLines={1}>
            {trackName} {config.showStreak ? `· 🔥 ${analytics.streakDays}d` : ''}
          </Text>
          {config.showTimer ? (
            <Text style={{ fontSize: 9.5 * fontScaleVal, fontWeight: '700', color: isTimerRunning ? accent : previewPalette.textMuted }}>
              {isTimerRunning ? '01:15:22 · Active' : '00:00:00 · Ready'}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: previewPalette.cardBg,
            borderWidth: 1,
            borderColor: previewPalette.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="settings-outline" size={12} color={previewPalette.textMuted} />
        </View>
        <View style={[styles.playPreview, { width: 28, height: 28, borderRadius: 14, backgroundColor: accent }]}>
          <Ionicons name={isTimerRunning ? 'pause' : 'play'} size={11} color="#FFFFFF" />
        </View>
        {config.showAddBtn !== false ? (
          <View style={[styles.addPillPreview, { backgroundColor: accent, paddingHorizontal: 9, paddingVertical: 5 }]}>
            <Text style={{ fontSize: 9.5 * fontScaleVal, fontWeight: '800', color: '#FFFFFF' }}>+ Add</Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  const renderMainBlock = () => {
    const ringEl = config.showRing ? (
      <View
        key="p-ring"
        style={{
          width: 72,
          alignItems: 'center',
          backgroundColor: previewPalette.cardBg,
          borderRadius: 14,
          paddingVertical: 5,
          paddingHorizontal: 3,
          borderWidth: 1,
          borderColor: previewPalette.border,
        }}
      >
        <MiniRingPreview
          ratio={primaryProg.ratio || 0.52}
          color={previewPalette.ringFill}
          trackBg={previewPalette.ringTrack}
          textColor={previewPalette.textMain}
          size={42}
          stroke={5}
        />
        <Text style={{ fontSize: 8.5 * fontScaleVal, fontWeight: '800', color: previewPalette.textMain, marginTop: 2 }}>
          {primaryProg.loggedHours}/{primaryProg.targetHours}h
        </Text>
      </View>
    ) : null;

    const tasksEl = config.showTasks ? (
      <View key="p-tasks" style={{ flex: 1, gap: 4 }}>
        {previewEmptyMode || sampleFeed.length === 0 ? (
          <View
            style={{
              backgroundColor: previewPalette.cardBg,
              borderRadius: 12,
              paddingHorizontal: 8,
              paddingVertical: 7,
              borderWidth: 1,
              borderColor: previewPalette.border,
            }}
          >
            <Text style={{ fontSize: 10 * fontScaleVal, fontWeight: '800', color: previewPalette.textMain }}>
              Fresh day — ready to shine!
            </Text>
            <Text style={{ fontSize: 8.5 * fontScaleVal, color: previewPalette.textMuted, marginTop: 1, marginBottom: 5 }}>
              Plan Top 3 or start a sprint
            </Text>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              <View style={{ backgroundColor: accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#FFFFFF' }}>+ Add</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setHiddenDemoIds({});
                  setPreviewEmptyMode(false);
                }}
                style={{
                  backgroundColor: previewPalette.recessedBg,
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderWidth: 1,
                  borderColor: previewPalette.border,
                }}
              >
                <Text style={{ fontSize: 8.5, fontWeight: '800', color: previewPalette.textMain }}>
                  ▶ Start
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
                gap: 5,
                backgroundColor: previewPalette.recessedBg,
                borderRadius: 10,
                paddingHorizontal: 5,
                paddingVertical: 4,
                borderWidth: 1,
                borderColor: previewPalette.border,
              }}
            >
              <TouchableOpacity
                onPress={() => handlePreviewMiss(item)}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: 'rgba(239,68,68,0.16)',
                  borderWidth: 1,
                  borderColor: '#EF4444',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#EF4444' }}>✕</Text>
              </TouchableOpacity>

              <Text numberOfLines={1} style={{ fontSize: 9.5 * fontScaleVal, fontWeight: '700', color: previewPalette.textMain, flex: 1 }}>
                {item.badge} {item.dueTime ? `${item.dueTime} ` : ''}{item.title}
              </Text>

              <TouchableOpacity
                onPress={() => handlePreviewComplete(item)}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: '#10B981',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFFFFF' }}>✓</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    ) : null;

    return (
      <View key="blk-main" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        {swapMiddleLR ? [tasksEl, ringEl] : [ringEl, tasksEl]}
      </View>
    );
  };

  const renderFooterBlock = () => {
    if (previewSize !== '4x3' || !(config.showSmiley || config.showGraph || (config.showExam && primaryExam))) {
      return null;
    }

    const iconEl = config.showSmiley ? (
      <View
        key="p-icon"
        style={{
          backgroundColor: previewPalette.cardBg,
          borderRadius: 14,
          paddingHorizontal: 7,
          paddingVertical: 5,
          borderWidth: 1,
          borderColor: previewPalette.border,
        }}
      >
        <AnimatedSmileyPreview
          accent={accent}
          mood={previewMood}
          companionId={companionId}
          customIconUri={config.customWidgetIconUri || ''}
          iconShape={iconShapeVal}
          iconSizeDp={iconSizeVal}
          iconBorderRing={iconBorderRingVal}
          showIconCaption={showIconCaptionVal}
          iconCaption={iconCaptionVal}
          mutedColor={previewPalette.textMuted}
          state={isTimerRunning ? 'focus' : 'idle'}
          onTap={() => setPreviewMood((m) => (m === 'happy' ? 'heart' : m === 'heart' ? 'sad' : 'happy'))}
        />
      </View>
    ) : null;

    const insightEl =
      config.showExam && primaryExam ? (
        <View
          key="p-insight"
          style={{
            flex: 1,
            backgroundColor: previewPalette.cardBg,
            borderRadius: 14,
            paddingHorizontal: 9,
            paddingVertical: 7,
            borderWidth: 1,
            borderColor: previewPalette.border,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
            <Text numberOfLines={1} style={{ fontSize: 9.5 * fontScaleVal, fontWeight: '800', color: previewPalette.textMain, flex: 1 }}>
              🎓 {primaryExam.title}
            </Text>
            <Text style={{ fontSize: 8.5 * fontScaleVal, fontWeight: '800', color: accent }}>
              {primaryExam.daysLeft <= 0 ? 'Today' : `${primaryExam.daysLeft}d`} · {primaryExam.readinessPct}%
            </Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: previewPalette.ringTrack, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${Math.max(5, primaryExam.readinessPct)}%`, backgroundColor: '#10B981' }} />
          </View>
        </View>
      ) : config.showGraph ? (
        <View
          key="p-insight"
          style={{
            flex: 1,
            backgroundColor: previewPalette.cardBg,
            borderRadius: 14,
            paddingHorizontal: 9,
            paddingVertical: 6,
            borderWidth: 1,
            borderColor: previewPalette.border,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
            <Text style={{ fontSize: 8.5 * fontScaleVal, fontWeight: '800', color: previewPalette.textMuted }}>
              {growthData.title}
            </Text>
            <Text style={{ fontSize: 8.5 * fontScaleVal, fontWeight: '800', color: accent }}>
              {growthData.primaryValue} ({growthData.deltaLabel})
            </Text>
          </View>
          <LiveGraphPreview
            graphInfo={growthData}
            accent={previewPalette.graphBar}
            trackBg={previewPalette.ringTrack}
            width={154}
            height={28}
          />
        </View>
      ) : null;

    return (
      <View key="blk-footer" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        {swapBottomLR ? [insightEl, iconEl] : [iconEl, insightEl]}
      </View>
    );
  };

  const renderTickerBlock = () =>
    config.showTicker !== false ? (
      <View key="blk-ticker" style={{ minHeight: tickerModeVal === 'wrap' ? 30 : 22, justifyContent: 'center' }}>
        {tickerModeVal === 'wrap' ? (
          <View
            style={{
              backgroundColor: previewPalette.tickerBg,
              borderRadius: 12,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderWidth: 1,
              borderColor: previewPalette.border,
            }}
          >
            <Text
              numberOfLines={2}
              style={{ fontSize: 8.5 * fontScaleVal, fontWeight: '800', color: previewPalette.tickerText, textAlign: 'center' }}
            >
              ✨ {resolvedPreviewTicker}
            </Text>
          </View>
        ) : (
          <RunningTickerPreview
            text={resolvedPreviewTicker}
            accent={accent}
            textColor={previewPalette.tickerText}
            bgColor={previewPalette.tickerBg}
          />
        )}
      </View>
    ) : null;

  const renderPreviewCardInner = () => (
    <View
      style={{
        backgroundColor: previewPalette.bg,
        borderRadius: previewSize === '2x1' ? 999 : radiusVal,
        borderWidth: 1,
        borderColor: previewPalette.border,
        padding: previewSize === '2x1' ? 8 : innerPaddingVal,
        width: '100%',
        minHeight: previewSize === '2x1' ? undefined : Math.min(265, Math.round(customHeightDp * 0.85)),
        justifyContent: 'space-between',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Subtle Color Pattern Tint Overlay */}
      {activePattern.id !== 'solid' ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, backgroundColor: activePattern.tint }} />
          <View style={{ height: '42%', backgroundColor: activePattern.band }} />
        </View>
      ) : null}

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
              customIconUri={config.customWidgetIconUri || ''}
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
        blockOrder.map((key) => {
          if (key === 'header') return renderHeaderBlock();
          if (key === 'main') return renderMainBlock();
          if (key === 'footer') return renderFooterBlock();
          if (key === 'ticker') return renderTickerBlock();
          return null;
        })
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
          <View style={{ marginLeft: 8 }}>
            <AppLogoIcon size={32} theme={theme} showRing />
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            <Text style={[styles.title, { color: theme.text }]}>
              Widget Studio
            </Text>
            <Text style={{ fontSize: 11, color: theme.textMuted }}>
              {widgetConfigMode
                ? 'Tap Save to place/update your widget'
                : 'Realistic home-screen widgets, companion & live pinning'}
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
          ) : (
            <TouchableOpacity
              onPress={() => navigation.navigate('ThemeSettings')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: theme.accentSoft,
                borderColor: theme.accentBorder,
                borderWidth: 1,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 999,
              }}
            >
              <Ionicons name="color-palette-outline" size={13} color={theme.accent} />
              <Text style={{ color: theme.accent, fontSize: 11, fontWeight: '800' }}>Themes →</Text>
            </TouchableOpacity>
          )}
        </View>

        {toastBanner ? (
          <View style={styles.toastBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#10B981' }}>{toastBanner}</Text>
          </View>
        ) : null}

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
            LIVE PREVIEW · {previewSize.toUpperCase()} · {config.customWidthDp > 0 ? `${config.customWidthDp}dp` : `${customWidthPct}%`} × {customHeightDp}dp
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
              style={[styles.previewFrame, { width: `${customWidthPct}%`, alignSelf: 'center', borderRadius: previewSize === '2x1' ? 999 : radiusVal, overflow: 'hidden' }]}
            >
              {renderPreviewCardInner()}
            </ImageBackground>
          ) : (
            <View style={[styles.previewFrame, { width: `${customWidthPct}%`, alignSelf: 'center', borderRadius: previewSize === '2x1' ? 999 : radiusVal }]}>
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 12 }}>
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

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Color Patterns (Layered Tint Backdrop)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {WIDGET_COLOR_PATTERNS.map((pat) => {
              const sel = (config.colorPattern || 'solid') === pat.id;
              return (
                <TouchableOpacity
                  key={pat.id}
                  onPress={() => {
                    setConfig((p) => ({ ...p, colorPattern: pat.id }));
                    showToast(`Pattern: ${pat.label}`);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 9,
                    paddingVertical: 6,
                    borderRadius: 12,
                    backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                    borderWidth: sel ? 1.5 : 1,
                    borderColor: sel ? pat.swatch : theme.accentBorderRecessed,
                  }}
                >
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: pat.swatch }} />
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.text }}>
                    {pat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        {/* Pro Color Deck (6 Curated Harmonies + Per-Element Color Picker) */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 0 }]}>
              Pro Color Deck (Every Element)
            </Text>
            {Object.keys(proColors).length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setConfig((p) => ({ ...p, proColors: {} }));
                  showToast('Pro colors reset to preset');
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.danger }}>Reset</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <Text style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 9 }}>
            Apply a curated harmony in 1 tap, or paint any element individually.
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 7 }}>
              {WIDGET_COLOR_HARMONIES.map((hm) => (
                <TouchableOpacity
                  key={hm.id}
                  onPress={() => {
                    setConfig((p) => ({ ...p, proColors: { ...hm.colors }, customAccent: hm.colors.accent }));
                    showToast(`Harmony: ${hm.label}`);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 12,
                    backgroundColor: hm.colors.bg,
                    borderWidth: 1.5,
                    borderColor: hm.colors.accent,
                  }}
                >
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: hm.colors.accent }} />
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: hm.colors.textMain }}>
                    {hm.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Select Element to Paint</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 9 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {PRO_COLOR_TARGETS.map((tg) => {
                const active = proColorTarget === tg.key;
                const dotCol = proColors[tg.key] || previewPalette[tg.key] || accent;
                return (
                  <TouchableOpacity
                    key={tg.key}
                    onPress={() => setProColorTarget(tg.key)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: active ? theme.accent : theme.trackBg,
                      borderWidth: 1,
                      borderColor: active ? theme.accent : theme.accentBorderRecessed,
                    }}
                  >
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dotCol, borderWidth: 1, borderColor: 'rgba(15,23,42,0.2)' }} />
                    <Text style={{ fontSize: 10, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {tg.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 8 }}>
            {QUICK_PRO_SWATCHES.map((hex) => {
              const sel = String(proColors[proColorTarget] || '').toUpperCase() === hex.toUpperCase();
              return (
                <TouchableOpacity
                  key={`pw-${hex}`}
                  onPress={() =>
                    setConfig((p) => ({
                      ...p,
                      proColors: { ...(p.proColors || {}), [proColorTarget]: hex },
                      ...(proColorTarget === 'accent' ? { customAccent: hex } : {}),
                    }))
                  }
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: hex,
                    borderWidth: sel ? 2.5 : 1,
                    borderColor: sel ? theme.accent : 'rgba(100,116,139,0.35)',
                  }}
                />
              );
            })}
          </View>
        </NeuCard>

        {/* All 22 Widget Icons / Companions (Birds, Flowers, Trees, Heritage, Mascots) */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
            Widget Icon & Companion ({COMPANION_OPTIONS.length} Designs)
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 8 }}>
            Includes Birds, Flowers, Banyan/Coconut/Banana/Palmyra Trees & Temple Gopuram!
          </Text>

          {/* Optional Custom Image for Widget Icon Slot (strict <= 500 KB check!) */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: config.customWidgetIconUri ? theme.accentSoft : theme.trackBg,
              borderRadius: 14,
              padding: 9,
              marginBottom: 9,
              borderWidth: 1,
              borderColor: config.customWidgetIconUri ? theme.accent : theme.accentBorderRecessed,
            }}
          >
            {config.customWidgetIconUri ? (
              <Image
                source={{ uri: config.customWidgetIconUri }}
                style={{ width: 38, height: 38, borderRadius: 10 }}
              />
            ) : (
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: theme.surfaceElevated, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="image-outline" size={18} color={theme.accent} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                Custom Widget Icon Image
              </Text>
              <Text style={{ fontSize: 9.5, color: theme.textMuted }}>
                Max 500 KB · 1:1 crop · auto-rejected if too large
              </Text>
            </View>
            <TouchableOpacity
              onPress={handlePickCustomWidgetIcon}
              style={{ backgroundColor: theme.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' }}>
                {config.customWidgetIconUri ? 'Change' : 'Upload'}
              </Text>
            </TouchableOpacity>
            {config.customWidgetIconUri ? (
              <TouchableOpacity
                onPress={handleRemoveCustomWidgetIcon}
                style={{ backgroundColor: 'rgba(239,68,68,0.14)', padding: 6, borderRadius: 999 }}
              >
                <Ionicons name="trash-outline" size={13} color="#EF4444" />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Icon Frame Shape, Size, Border Ring & Caption Controls */}
          <View style={{ backgroundColor: theme.trackBg, borderRadius: 14, padding: 10, marginBottom: 10, gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {WIDGET_ICON_SHAPES.map((sh) => {
                const sel = iconShapeVal === sh.id;
                return (
                  <TouchableOpacity
                    key={sh.id}
                    onPress={() => setConfig((p) => ({ ...p, iconShape: sh.id }))}
                    style={{
                      flex: 1,
                      paddingVertical: 5,
                      borderRadius: 9,
                      alignItems: 'center',
                      backgroundColor: sel ? theme.accent : theme.surfaceElevated,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {sh.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
              {WIDGET_ICON_SIZES.map((sz) => {
                const sel = Math.abs(iconSizeVal - sz.dp) <= 4;
                return (
                  <TouchableOpacity
                    key={sz.id}
                    onPress={() => setConfig((p) => ({ ...p, iconSizeDp: sz.dp }))}
                    style={{
                      flex: 1,
                      paddingVertical: 5,
                      borderRadius: 9,
                      alignItems: 'center',
                      backgroundColor: sel ? theme.accent : theme.surfaceElevated,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {sz.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                onPress={() => setConfig((p) => ({ ...p, iconBorderRing: p.iconBorderRing === false }))}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: 9,
                  backgroundColor: iconBorderRingVal ? theme.accentSoft : theme.surfaceElevated,
                  borderWidth: 1,
                  borderColor: iconBorderRingVal ? theme.accent : 'transparent',
                }}
              >
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: iconBorderRingVal ? theme.accent : theme.textMuted }}>
                  Ring {iconBorderRingVal ? 'ON' : 'OFF'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput
                value={iconCaptionVal}
                onChangeText={(txt) => setConfig((p) => ({ ...p, iconCaption: txt.slice(0, 12) }))}
                placeholder="Optional icon label (e.g., Focus!)"
                placeholderTextColor={theme.textSoft}
                style={{
                  flex: 1,
                  backgroundColor: theme.surfaceElevated,
                  borderRadius: 9,
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  fontSize: 11,
                  fontWeight: '700',
                  color: theme.text,
                }}
              />
              <TouchableOpacity
                onPress={() => setConfig((p) => ({ ...p, showIconCaption: p.showIconCaption === false }))}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  borderRadius: 9,
                  backgroundColor: showIconCaptionVal ? theme.accentSoft : theme.surfaceElevated,
                }}
              >
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: showIconCaptionVal ? theme.accent : theme.textMuted }}>
                  Label {showIconCaptionVal ? 'ON' : 'OFF'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 9 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {COMPANION_CATEGORIES.map((cat) => {
                const active = widgetIconCat === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setWidgetIconCat(cat)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: active ? theme.accent : theme.trackBg,
                      borderWidth: 1,
                      borderColor: active ? theme.accent : theme.accentBorderRecessed,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {filteredWidgetCompanions.map((comp) => {
              const sel = companionId === comp.key;
              return (
                <TouchableOpacity
                  key={comp.key}
                  onPress={() => {
                    applyAppearanceSettings({ companion_id: comp.key });
                    showToast(`Widget icon: ${comp.name}`);
                  }}
                  style={{
                    width: '23%',
                    minWidth: 70,
                    flexGrow: 1,
                    alignItems: 'center',
                    paddingVertical: 7,
                    paddingHorizontal: 3,
                    borderRadius: 14,
                    backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                    borderWidth: sel ? 1.8 : 1,
                    borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                  }}
                >
                  <CompanionMascot companionId={comp.key} state={sel ? 'focus' : 'idle'} accent={theme.accent} size={42} />
                  <Text numberOfLines={1} style={{ fontSize: 9.5, fontWeight: '800', color: sel ? theme.accent : theme.text, marginTop: 2 }}>
                    {comp.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        {/* Custom Size Controls (Exact Numeric Values + Quick Presets) */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 8 }]}>
            Custom Widget Size (Type Exact Values)
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            {WIDGET_CUSTOM_SIZES.map((sz) => {
              const sel = Math.abs(customHeightDp - sz.heightDp) < 16 && Math.abs(customWidthPct - sz.widthPct) < 8;
              return (
                <TouchableOpacity
                  key={sz.id}
                  onPress={() => {
                    handleSelectPreviewSize(sz.previewSize);
                    setConfig((p) => ({ ...p, customWidthPct: sz.widthPct, customHeightDp: sz.heightDp, customWidthDp: 0 }));
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 7,
                    borderRadius: 10,
                    alignItems: 'center',
                    backgroundColor: sel ? theme.accent : theme.trackBg,
                    borderWidth: 1,
                    borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {sz.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[
              { label: 'Width %', key: 'customWidthPct', min: 68, max: 100, val: customWidthPct },
              { label: 'Height dp', key: 'customHeightDp', min: 72, max: 320, val: customHeightDp },
              { label: 'Radius dp', key: 'cornerRadius', min: 14, max: 36, val: radiusVal },
              { label: 'Pad dp', key: 'innerPaddingDp', min: 6, max: 14, val: innerPaddingVal },
              { label: 'Font %', key: 'fontScalePct', min: 85, max: 118, val: Math.round(fontScaleVal * 100) },
            ].map((fld) => (
              <View key={fld.key} style={{ width: '31%', flexGrow: 1, backgroundColor: theme.trackBg, borderRadius: 11, padding: 7 }}>
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: theme.textMuted, marginBottom: 3 }}>
                  {fld.label}
                </Text>
                <TextInput
                  keyboardType="number-pad"
                  value={String(fld.val)}
                  onChangeText={(txt) => {
                    const num = parseInt(txt.replace(/[^0-9]/g, ''), 10);
                    if (Number.isNaN(num)) return;
                    const clamped = Math.max(fld.min, Math.min(fld.max, num));
                    setConfig((p) => ({ ...p, [fld.key]: clamped }));
                  }}
                  style={{
                    backgroundColor: theme.surfaceElevated,
                    borderRadius: 8,
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    fontSize: 12,
                    fontWeight: '800',
                    color: theme.text,
                    textAlign: 'center',
                  }}
                />
              </View>
            ))}
          </View>
        </NeuCard>

        {/* Rearrange Widget Elements (Presets + ▲/▼ + Swap L/R + Running Text) */}
        <NeuCard theme={theme} radius={20} padding={14} style={{ marginBottom: 12 }}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
            Rearrange Elements (Synced Live on Phone!)
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 9 }}>
            Move Icon/Lotus to top, Ring to bottom, or swap Left &amp; Right — mirrors 1:1 on your Android home screen!
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {WIDGET_LAYOUT_PRESETS.map((lp) => {
                const active = config.layoutPreset === lp.id;
                return (
                  <TouchableOpacity
                    key={lp.id}
                    onPress={() => {
                      setConfig((p) => ({
                        ...p,
                        layoutPreset: lp.id,
                        blockOrder: [...lp.blockOrder],
                        swapMiddleLR: lp.swapMiddleLR,
                        swapBottomLR: lp.swapBottomLR,
                      }));
                      showToast(`Layout: ${lp.label}`);
                    }}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      borderRadius: 11,
                      backgroundColor: active ? theme.accent : theme.trackBg,
                      borderWidth: 1,
                      borderColor: active ? theme.accent : theme.accentBorderRecessed,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {lp.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 7, marginBottom: 10 }}>
            <TouchableOpacity
              onPress={() => setConfig((p) => ({ ...p, swapMiddleLR: !p.swapMiddleLR }))}
              style={{
                flex: 1,
                paddingVertical: 7,
                borderRadius: 10,
                alignItems: 'center',
                backgroundColor: swapMiddleLR ? theme.accentSoft : theme.trackBg,
                borderWidth: 1,
                borderColor: swapMiddleLR ? theme.accent : theme.accentBorderRecessed,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: swapMiddleLR ? theme.accent : theme.text }}>
                ⇄ Swap Ring / Tasks
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setConfig((p) => ({ ...p, swapBottomLR: !p.swapBottomLR }))}
              style={{
                flex: 1,
                paddingVertical: 7,
                borderRadius: 10,
                alignItems: 'center',
                backgroundColor: swapBottomLR ? theme.accentSoft : theme.trackBg,
                borderWidth: 1,
                borderColor: swapBottomLR ? theme.accent : theme.accentBorderRecessed,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: swapBottomLR ? theme.accent : theme.text }}>
                ⇄ Swap Icon / Graph
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ gap: 6, marginBottom: 12 }}>
            {blockOrder.map((key, idx) => (
              <View
                key={`ord-${key}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: theme.trackBg,
                  borderRadius: 12,
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                  borderWidth: 1,
                  borderColor: theme.accentBorderRecessed,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text, flex: 1 }}>
                  {idx + 1}. {BLOCK_LABELS[key] || key}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    disabled={idx === 0}
                    onPress={() => moveBlock(idx, -1)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 10,
                      backgroundColor: theme.surfaceElevated,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: idx === 0 ? 0.35 : 1,
                    }}
                  >
                    <Ionicons name="arrow-up" size={14} color={theme.accent} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={idx === blockOrder.length - 1}
                    onPress={() => moveBlock(idx, 1)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 10,
                      backgroundColor: theme.surfaceElevated,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: idx === blockOrder.length - 1 ? 0.35 : 1,
                    }}
                  >
                    <Ionicons name="arrow-down" size={14} color={theme.accent} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
              Motivational Banner (Zero-Clip!)
            </Text>
            <NeuToggle
              value={config.showTicker !== false}
              onValueChange={() => setConfig((p) => ({ ...p, showTicker: p.showTicker === false }))}
              theme={theme}
              width={48}
              height={25}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 5, marginBottom: 7 }}>
            {WIDGET_TICKER_MODES.map((tm) => {
              const sel = tickerModeVal === tm.id;
              return (
                <TouchableOpacity
                  key={tm.id}
                  onPress={() => setConfig((p) => ({ ...p, tickerMode: tm.id, showTicker: true }))}
                  style={{
                    flex: 1,
                    paddingVertical: 5,
                    borderRadius: 9,
                    alignItems: 'center',
                    backgroundColor: sel ? theme.accent : theme.trackBg,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {tm.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <NeuRecessed theme={theme} radius={12} padding={3} style={{ marginBottom: 7 }}>
            <TextInput
              value={config.tickerText || ''}
              onChangeText={(txt) => setConfig((p) => ({ ...p, tickerText: txt }))}
              placeholder="Enter motivational running text..."
              placeholderTextColor={theme.textSoft}
              style={{ paddingHorizontal: 10, paddingVertical: 7, fontSize: 11.5, fontWeight: '700', color: theme.text }}
            />
          </NeuRecessed>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {TICKER_PHRASE_PRESETS.map((phrase, idx) => (
                <TouchableOpacity
                  key={`phr-${idx}`}
                  onPress={() => setConfig((p) => ({ ...p, tickerText: phrase, showTicker: true }))}
                  style={{
                    backgroundColor: theme.trackBg,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: theme.accentBorderRecessed,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                    {phrase.slice(0, 26)}…
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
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

          {(() => {
            const stMeta = getPaperColorMeta(stickyStyle.color);
            const stFmt = stickyStyle.paperStyle || 'executive';
            const isDarkSt = stFmt === 'dark_slate';
            return (
              <View
                style={{
                  backgroundColor: isDarkSt ? '#151923' : stFmt === 'polaroid' ? '#FFFFFF' : stMeta.hex,
                  borderRadius: stickyRadius,
                  overflow: 'hidden',
                  marginBottom: 12,
                  borderWidth: stFmt === 'polaroid' ? 3 : 1,
                  borderLeftWidth: stFmt === 'index_card' ? 6 : stFmt === 'polaroid' ? 3 : 1,
                  borderColor: stFmt === 'polaroid' ? stMeta.edge : isDarkSt ? `${stMeta.band}66` : 'rgba(15,23,42,0.14)',
                  borderLeftColor: stFmt === 'index_card' ? stMeta.band : stFmt === 'polaroid' ? stMeta.edge : isDarkSt ? `${stMeta.band}66` : 'rgba(15,23,42,0.14)',
                }}
              >
                {stFmt === 'executive' ? (
                  <View style={{ backgroundColor: stMeta.band, paddingHorizontal: 10, paddingVertical: 5 }}>
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 }}>
                      EXECUTIVE NOTE · {(stickyStyle.sizePreset || 'small_2x2').replace('_', ' ').toUpperCase()}
                    </Text>
                  </View>
                ) : null}
                <View style={{ padding: 10 }}>
                  <Text style={{ fontSize: 9, fontWeight: '800', color: isDarkSt ? stMeta.hex : stMeta.ink, opacity: 0.85, marginBottom: 2 }}>
                    {isDarkSt ? '🌙 NIGHT SLATE' : stFmt === 'pushpin' ? '📌 PUSHPIN NOTE' : stFmt === 'polaroid' ? 'FRAME PREVIEW' : 'STICKY PREVIEW'}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: isDarkSt ? '#F8FAFC' : stMeta.ink, textAlign: stFmt === 'polaroid' ? 'center' : 'left' }}>
                    Clear, bold &amp; ultra-readable on any wallpaper
                  </Text>
                </View>
              </View>
            );
          })()}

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

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>5 Readable External Formats</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {PRIMARY_STICKY_STYLES_STUDIO.map((ps) => {
                const sel = (stickyStyle.paperStyle || 'executive') === ps.id;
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
