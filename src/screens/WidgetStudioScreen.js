import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  ImageBackground,
  Modal,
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
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Rect } from 'react-native-svg';

import AppLogoIcon from '../components/AppLogoIcon';
import CompanionMascot from '../components/CompanionMascot';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import NeuToggle from '../components/NeuToggle';
import { isFlagOn } from '../config/featureFlags';
import { useApp, useTimerSeconds } from '../context/AppContext';
import { setWidgetNoteMapping } from '../db/database';
import StudioV2Screen from '../features/widgetStudio/StudioV2Screen';
import { pickAndCropWidgetPhoto } from '../features/widgetStudio/photoCrop';
import {
  buildWidgetActiveFeed,
  formatDateYYYYMMDD,
  formatTimeHHMM,
} from '../services/taskWindowEngine';
import {
  WIDGET_OPACITY_PRESETS,
  WIDGET_RADIUS_PRESETS,
  computeSevenDayGrowthSeries,
  resolveModularWidgetPalette,
} from '../services/widgetBlocksService';
import { getDailyWish } from '../utils/wishesEngine';
import {
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
} from '../widget/stickyPaperPresets';
import {
  DEFAULT_WIDGET_CONFIG,
  STICKY_SIZE_PRESETS,
  WIDGET_COLOR_HARMONIES,
  WIDGET_LAYOUT_PRESETS,
  WIDGET_SURFACE_STYLES,
  buildWidgetSnapshot,
  pickPinnedStickyNote,
  pinAndroidWidget,
  refreshAllPinnedWidgetsFromDb,
  resolveFocusWidgetNameForSize,
} from '../widget/widgetBridge';

const STUDIO_TABS = [
  { id: 'canvas', label: 'Canvas', icon: 'apps-outline' },
  { id: 'elements', label: 'Elements', icon: 'add-circle-outline' },
  { id: 'photo', label: 'Photo & Crop', icon: 'crop-outline' },
  { id: 'style', label: 'Style', icon: 'color-palette-outline' },
  { id: 'wishes', label: 'Wishes', icon: 'sparkles-outline' },
];

const SIZE_PRESETS = [
  { id: '2x1', label: '2×1 Pill', shape: 'pill_oneui', aspect: [2, 1], targetPx: { width: 480, height: 240 }, provider: 'FocusWidgetPill', height: 82 },
  { id: '4x2', label: '4×2 Compact', shape: 'compact_4x2', aspect: [2, 1], targetPx: { width: 720, height: 360 }, provider: 'FocusWidgetCompact', height: 152 },
  { id: '4x3', label: '4×3 Full', shape: 'card_4x3', aspect: [4, 3], targetPx: { width: 720, height: 540 }, provider: 'FocusWidgetFull', height: 224 },
  { id: '2x2', label: '2×2 Sticky', shape: 'square_2x2', aspect: [1, 1], targetPx: { width: 480, height: 480 }, provider: 'StickyNoteWidget', height: 170 },
];

const PALETTE_ELEMENTS = [
  { key: 'showTasks', label: 'Tasks', icon: 'checkbox-outline' },
  { key: 'showVoiceMic', label: 'Voice Mic', icon: 'mic-outline' },
  { key: 'showSmiley', label: 'Smiley', icon: 'happy-outline' },
  { key: 'showWishes', label: 'Motivation / Wishes', icon: 'sparkles-outline' },
  { key: 'showTimer', label: 'Clock / Countdown', icon: 'time-outline' },
  { key: 'showRing', label: 'Progress Ring', icon: 'pie-chart-outline' },
  { key: 'showStickyNote', label: 'Sticky Note', icon: 'document-text-outline' },
];

const DEFAULT_CANVAS_POS = {
  showTimer: { x: 0.04, y: 0.08 },
  showVoiceMic: { x: 0.66, y: 0.08 },
  showRing: { x: 0.04, y: 0.34 },
  showTasks: { x: 0.30, y: 0.34 },
  showSmiley: { x: 0.78, y: 0.34 },
  showStickyNote: { x: 0.04, y: 0.58 },
  showWishes: { x: 0.04, y: 0.78 },
};

const STICKY_MENU_STYLES = STICKY_PAPER_STYLES.filter((s) =>
  ['executive', 'index_card', 'polaroid', 'dark_slate', 'pushpin'].includes(s.id)
);

function snapToGrid(val, step = 0.05) {
  return Math.round(val / step) * step;
}

function MiniRing({ ratio = 0.5, color = '#FF5A36', track = '#DCE2EC', text = '#0F172A', size = 34 }) {
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  const pct = Math.round(clamped * 100);
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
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
      <Text style={{ position: 'absolute', fontSize: 8, fontWeight: '800', color: text }}>{pct}%</Text>
    </View>
  );
}

/** Draggable element chip placed inside the Canva-style live canvas */
function DraggableCanvasNode({
  elKey,
  pos,
  canvasW,
  canvasH,
  onMoveEnd,
  onRemove,
  children,
}) {
  const [dragging, setDragging] = useState(false);
  const offsetRef = useRef({ dx: 0, dy: 0 });
  const [delta, setDelta] = useState({ dx: 0, dy: 0 });

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 4 || Math.abs(gs.dy) > 4,
        onPanResponderGrant: () => {
          setDragging(true);
          offsetRef.current = { dx: 0, dy: 0 };
        },
        onPanResponderMove: (_, gs) => {
          offsetRef.current = { dx: gs.dx, dy: gs.dy };
          setDelta({ dx: gs.dx, dy: gs.dy });
        },
        onPanResponderRelease: (_, gs) => {
          setDragging(false);
          setDelta({ dx: 0, dy: 0 });
          const nextX = pos.x + gs.dx / Math.max(120, canvasW);
          const nextY = pos.y + gs.dy / Math.max(80, canvasH);
          // Drag off canvas bounds to remove element
          if (nextX < -0.18 || nextX > 1.08 || nextY < -0.22 || nextY > 1.12) {
            onRemove?.(elKey);
            return;
          }
          onMoveEnd?.(elKey, {
            x: Math.max(0.02, Math.min(0.78, snapToGrid(nextX, 0.04))),
            y: Math.max(0.04, Math.min(0.80, snapToGrid(nextY, 0.04))),
          });
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          setDelta({ dx: 0, dy: 0 });
        },
      }),
    [elKey, pos.x, pos.y, canvasW, canvasH, onMoveEnd, onRemove]
  );

  return (
    <View
      {...responder.panHandlers}
      style={{
        position: 'absolute',
        left: Math.round(pos.x * canvasW + delta.dx),
        top: Math.round(pos.y * canvasH + delta.dy),
        zIndex: dragging ? 40 : 10,
        opacity: dragging ? 0.88 : 1,
        transform: [{ scale: dragging ? 1.05 : 1 }],
      }}
    >
      {children}
    </View>
  );
}

export default function WidgetStudioScreen(props) {
  const { settings } = useApp();
  if (isFlagOn(settings, 'ff_studio_v2')) return <StudioV2Screen {...props} />;
  return <LegacyWidgetStudioScreen {...props} />;
}

function LegacyWidgetStudioScreen({ navigation, widgetConfigMode = null }) {
  const insets = useSafeAreaInsets();
  const elapsedSeconds = useTimerSeconds();
  const {
    theme,
    companionId,
    settings,
    tasks,
    reminders,
    exams,
    workLogs,
    activeTimer,
    currentTimerTrack,
    analytics,
    stickyNotes,
    todayLeisureMinutes,
    leisureCapMinutes,
    saveSettingValue,
  } = useApp();

  const [activeTab, setActiveTab] = useState('canvas');
  const [stickyMenuOpen, setStickyMenuOpen] = useState(false);
  const [toastBanner, setToastBanner] = useState('');
  const [canvasDims, setCanvasDims] = useState({ w: 300, h: 210 });

  const [templateId] = useState(settings.widget_template_id || 'classic');
  const [previewSize, setPreviewSize] = useState(() => {
    if (settings.widget_shape === 'pill_oneui') return '2x1';
    if (settings.widget_shape === 'compact_4x2') return '4x2';
    return '4x3';
  });
  const [shapeId, setShapeId] = useState(settings.widget_shape || 'card_4x3');
  const [surfaceStyle, setSurfaceStyle] = useState(settings.widget_surface_style || 'minimal_ivory');
  const [bgPhotoUri, setBgPhotoUri] = useState(settings.widget_bg_photo_uri || '');
  const [bgOverlayMode, setBgOverlayMode] = useState(settings.widget_bg_overlay_mode || 'dark');
  const [bgOverlayOpacity, setBgOverlayOpacity] = useState(() => {
    const v = Number(settings.widget_bg_overlay_opacity);
    return Number.isFinite(v) && v >= 0.2 && v <= 0.85 ? v : 0.52;
  });
  const [showWishesGlobal, setShowWishesGlobal] = useState(settings.show_wishes !== 'false');
  const [previewMood, setPreviewMood] = useState(settings.smiley_mood || 'happy');

  const [config, setConfig] = useState(() => {
    try {
      return { ...DEFAULT_WIDGET_CONFIG, ...JSON.parse(settings.widget_config_json || '{}') };
    } catch {
      return { ...DEFAULT_WIDGET_CONFIG };
    }
  });

  const [elementPositions, setElementPositions] = useState(() => {
    try {
      const parsed = JSON.parse(settings.widget_config_json || '{}');
      return { ...DEFAULT_CANVAS_POS, ...(parsed.canvasPositions || {}) };
    } catch {
      return { ...DEFAULT_CANVAS_POS };
    }
  });

  const [stickyStyle, setStickyStyle] = useState(() => {
    try {
      return {
        color: '#FEF3C7',
        fontStyle: 'clean',
        size: 'medium',
        sizePreset: 'small_2x2',
        paperStyle: 'executive',
        roundness: 'rounded',
        ...JSON.parse(settings.sticky_widget_style_json || '{}'),
      };
    } catch {
      return {
        color: '#FEF3C7',
        fontStyle: 'clean',
        size: 'medium',
        sizePreset: 'small_2x2',
        paperStyle: 'executive',
        roundness: 'rounded',
      };
    }
  });

  const sliderWRef = useRef(240);
  const overlaySlider = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, sliderWRef.current)));
          setBgOverlayOpacity(Number((0.2 + r * 0.65).toFixed(2)));
        },
        onPanResponderMove: (e) => {
          const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, sliderWRef.current)));
          setBgOverlayOpacity(Number((0.2 + r * 0.65).toFixed(2)));
        },
      }),
    []
  );

  const sizeMeta = SIZE_PRESETS.find((s) => s.id === previewSize) || SIZE_PRESETS[2];
  const proColors = config.proColors && typeof config.proColors === 'object' ? config.proColors : {};
  const accent = (proColors.accent || config.customAccent || theme.accent || '#FF5A36').slice(0, 7);
  const opacityVal = Number.isFinite(Number(config.opacity)) ? Number(config.opacity) : 0.92;
  const radiusVal = previewSize === '2x1' ? 999 : Math.max(14, Math.min(34, Number(config.cornerRadius) || 24));
  const usePhoto = surfaceStyle === 'custom_photo' && Boolean(bgPhotoUri);

  const basePalette = resolveModularWidgetPalette({
    surfaceStyle: usePhoto ? 'custom_photo' : surfaceStyle,
    isDark: theme.isDark,
    opacity: opacityVal,
    accentColor: accent,
    photoOverlayMode: bgOverlayMode,
    photoOverlayOpacity: bgOverlayOpacity,
  });
  const palette = {
    ...basePalette,
    bg: proColors.bg || basePalette.bg,
    cardBg: proColors.cardBg || basePalette.cardBg,
    textMain: proColors.textMain || basePalette.textMain,
    textMuted: proColors.textMuted || basePalette.textMuted,
    tickerBg: proColors.tickerBg || basePalette.recessedBg,
    tickerText: proColors.tickerText || accent,
    border: proColors.border || basePalette.border,
  };

  const now = new Date();
  const dailyWish = useMemo(
    () =>
      getDailyWish(now, {
        country: settings.user_country || 'India',
        state: settings.user_state || 'Tamil Nadu',
        birthdayMMDD: settings.user_birthday_mmdd || '',
        anniversaryMMDD: settings.user_anniversary_mmdd || '',
        userName: settings.user_name || '',
      }),
    [settings.user_country, settings.user_state, settings.user_birthday_mmdd, settings.user_anniversary_mmdd, settings.user_name]
  );

  const liveFeed = useMemo(
    () => buildWidgetActiveFeed(tasks, reminders, formatDateYYYYMMDD(now), formatTimeHHMM(now)),
    [tasks, reminders]
  );

  const showToast = (msg) => {
    setToastBanner(msg);
    if (Platform.OS === 'android') {
      try {
        ToastAndroid.show(msg, ToastAndroid.SHORT);
      } catch {
        // ignore
      }
    }
    setTimeout(() => setToastBanner(''), 2200);
  };

  /** Smart Photo Crop locked to the EXACT aspect ratio of the selected widget size */
  const handlePickSmartCroppedPhoto = async () => {
    try {
      const res = await pickAndCropWidgetPhoto(sizeMeta);
      if (res.permissionDenied) {
        Alert.alert('Photo Permission', 'Allow gallery access to choose a widget background photo.');
        return;
      }
      if (res.canceled || !res.uri) return;
      setBgPhotoUri(res.uri);
      setSurfaceStyle('custom_photo');
      showToast(`Cropped ${sizeMeta.aspect[0]}:${sizeMeta.aspect[1]} (${res.width}×${res.height}) for ${sizeMeta.label}`);
    } catch (err) {
      Alert.alert('Crop Error', err?.message || 'Could not pick photo.');
    }
  };

  const persistAll = async () => {
    const mergedCfg = { ...config, canvasPositions: elementPositions, showWishes: showWishesGlobal };
    await saveSettingValue('widget_surface_style', surfaceStyle);
    await saveSettingValue('widget_template_id', templateId);
    await saveSettingValue('widget_shape', shapeId);
    await saveSettingValue('widget_config_json', JSON.stringify(mergedCfg));
    await saveSettingValue('sticky_widget_style_json', JSON.stringify(stickyStyle));
    await saveSettingValue('smiley_mood', previewMood);
    await saveSettingValue('widget_bg_photo_uri', bgPhotoUri);
    await saveSettingValue('widget_bg_overlay_mode', bgOverlayMode);
    await saveSettingValue('widget_bg_overlay_opacity', String(bgOverlayOpacity));
    await saveSettingValue('show_wishes', showWishesGlobal ? 'true' : 'false');
    await refreshAllPinnedWidgetsFromDb();
  };

  const handleApplyAndRefresh = async () => {
    await persistAll();
    showToast('Widget updated!');
    if (widgetConfigMode?.renderWidget && widgetConfigMode?.widgetInfo) {
      try {
        // eslint-disable-next-line global-require
        const { FocusDashboardWidget } = require('../widget/FocusDashboardWidget');
        const snap = buildWidgetSnapshot({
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
          widgetConfig: { ...config, showWishes: showWishesGlobal },
          streakDays: analytics.streakDays || 0,
          pinnedStickyNote: pickPinnedStickyNote(stickyNotes),
          growthData: computeSevenDayGrowthSeries(workLogs, tasks, now),
          companionId,
          smileyMood: previewMood,
          primaryExam: exams[0] || null,
          bgPhotoUri,
          bgOverlayMode,
          bgOverlayOpacity,
          dailyWish,
          showWishes: showWishesGlobal,
          audienceMode: settings.audience_mode || 'hybrid',
        });
        widgetConfigMode.renderWidget(
          <FocusDashboardWidget
            snapshot={snap}
            widgetWidth={Number(widgetConfigMode.widgetInfo.width) || 320}
            widgetHeight={Number(widgetConfigMode.widgetInfo.height) || 235}
          />
        );
        widgetConfigMode.setResult?.('ok');
      } catch {
        // ignore
      }
    }
  };

  const handlePinProvider = async (providerName) => {
    await persistAll();
    if (providerName === 'StickyNoteWidget' && stickyNotes[0]?.id) {
      if (widgetConfigMode?.widgetInfo?.widgetId != null) {
        await setWidgetNoteMapping(widgetConfigMode.widgetInfo.widgetId, stickyNotes[0].id).catch(() => {});
      } else {
        await saveSettingValue('pending_pin_sticky_note_id', String(stickyNotes[0].id));
      }
    }
    const res = await pinAndroidWidget(providerName);
    if (!res.pinned) {
      Alert.alert(
        'Add Widget to Home Screen',
        'Long-press your home screen → Widgets → AMG Focus Flow → pick your size.'
      );
    }
  };

  const toggleElement = (key) => {
    if (key === 'showWishes') {
      const next = !showWishesGlobal;
      setShowWishesGlobal(next);
      setConfig((p) => ({ ...p, showWishes: next, showTicker: next }));
      showToast(next ? 'Wishes added to canvas' : 'Wishes removed');
      return;
    }
    setConfig((p) => {
      const next = p[key] === false ? true : !p[key];
      showToast(next ? 'Added to canvas' : 'Removed from canvas');
      return { ...p, [key]: next };
    });
  };

  const handleMoveElement = (elKey, nextPos) => {
    setElementPositions((prev) => ({ ...prev, [elKey]: nextPos }));
  };

  const handleRemoveElement = (elKey) => {
    if (elKey === 'showWishes') {
      setShowWishesGlobal(false);
      setConfig((p) => ({ ...p, showWishes: false, showTicker: false }));
    } else {
      setConfig((p) => ({ ...p, [elKey]: false }));
    }
    showToast('Element removed');
  };

  const isElementOn = (key) => {
    if (key === 'showWishes') return showWishesGlobal && config.showWishes !== false;
    if (key === 'showStickyNote') return Boolean(config.showStickyNote);
    return config[key] !== false;
  };

  const activeTaskLabel = liveFeed[0]?.title || 'Morning Focus Block';
  const wishLine = dailyWish?.text || '✨ Stay focused & steady today!';
  const primaryProg = analytics.monthlyPrimaryProgress || { loggedHours: '0.0', targetHours: 80, ratio: 0.4 };
  const sliderPct = Math.max(0, Math.min(1, (bgOverlayOpacity - 0.2) / 0.65));

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      {/* Compact Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (widgetConfigMode ? handleApplyAndRefresh() : navigation?.goBack?.())}
          style={[styles.iconBtn, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}
        >
          <Ionicons name="chevron-back" size={20} color={theme.text} />
        </TouchableOpacity>
        <View style={{ marginLeft: 8 }}>
          <AppLogoIcon size={28} theme={theme} showRing />
        </View>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={[styles.title, { color: theme.text }]}>Widget Studio</Text>
          <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
            Canva-style canvas · tap or drag elements
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setStickyMenuOpen(true)}
          style={[styles.pillBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
        >
          <Ionicons name="document-text-outline" size={13} color={theme.accent} />
          <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>Sticky</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleApplyAndRefresh}
          style={[styles.saveTopBtn, { backgroundColor: accent }]}
        >
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>Save</Text>
        </TouchableOpacity>
      </View>

      {toastBanner ? (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={14} color="#10B981" />
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#10B981' }}>{toastBanner}</Text>
        </View>
      ) : null}

      {/* ========== TOP: CANVA-STYLE INTERACTIVE CANVAS ========== */}
      <View
        style={[
          styles.canvasStage,
          { backgroundColor: theme.isDark ? '#0B1120' : '#CBD5E1', borderColor: theme.accentBorder },
        ]}
      >
        <View style={styles.sizeRow}>
          {SIZE_PRESETS.map((s) => {
            const sel = previewSize === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => {
                  setPreviewSize(s.id);
                  setShapeId(s.shape);
                }}
                style={[styles.sizeChip, { backgroundColor: sel ? accent : 'rgba(255,255,255,0.22)' }]}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.isDark ? '#E2E8F0' : '#0F172A' }}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Interactive Snap-to-Grid Widget Canvas */}
        <View
          onLayout={(e) =>
            setCanvasDims({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
          }
          style={{
            width: previewSize === '2x2' ? 196 : '100%',
            height: sizeMeta.height,
            alignSelf: 'center',
            borderRadius: radiusVal,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: palette.border,
            backgroundColor: palette.bg,
          }}
        >
          {usePhoto ? (
            <ImageBackground
              source={{ uri: bgPhotoUri }}
              style={StyleSheet.absoluteFill}
              imageStyle={{ borderRadius: radiusVal }}
            >
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor:
                      bgOverlayMode === 'light'
                        ? `rgba(255,255,255,${bgOverlayOpacity})`
                        : `rgba(15,23,42,${bgOverlayOpacity})`,
                  },
                ]}
              />
            </ImageBackground>
          ) : null}

          {/* Subtle Snap-to-Grid Dots */}
          <View pointerEvents="none" style={styles.gridOverlay}>
            <View style={[styles.gridLineH, { top: '33%', borderColor: palette.border }]} />
            <View style={[styles.gridLineH, { top: '66%', borderColor: palette.border }]} />
            <View style={[styles.gridLineV, { left: '50%', borderColor: palette.border }]} />
          </View>

          {previewSize === '2x1' ? (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 6 }}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '800', color: palette.textMain }}>
                  {activeTaskLabel}
                </Text>
                <Text style={{ fontSize: 9.5, fontWeight: '700', color: accent }}>
                  {activeTimer ? 'Active' : `${primaryProg.loggedHours}h · Ready`}
                </Text>
              </View>
              {isElementOn('showVoiceMic') ? (
                <View style={[styles.pillCircle, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
                  <Ionicons name="mic-outline" size={14} color={accent} />
                </View>
              ) : null}
              <View style={[styles.pillCircle, { backgroundColor: accent, borderColor: accent }]}>
                <Ionicons name={activeTimer ? 'pause' : 'play'} size={12} color="#FFFFFF" />
              </View>
              <View style={[styles.pillCircle, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
                <Ionicons name="add" size={15} color={palette.textMain} />
              </View>
            </View>
          ) : (
            <>
              {isElementOn('showTimer') ? (
                <DraggableCanvasNode
                  elKey="showTimer"
                  pos={elementPositions.showTimer || DEFAULT_CANVAS_POS.showTimer}
                  canvasW={canvasDims.w}
                  canvasH={canvasDims.h}
                  onMoveEnd={handleMoveElement}
                  onRemove={handleRemoveElement}
                >
                  <View style={[styles.canvasChip, { backgroundColor: palette.cardBg, borderColor: palette.border }]}>
                    <Ionicons name="time-outline" size={12} color={accent} />
                    <Text style={{ fontSize: 10, fontWeight: '800', color: palette.textMain }}>
                      {activeTimer ? '01:12' : 'Ready'}
                    </Text>
                  </View>
                </DraggableCanvasNode>
              ) : null}

              {isElementOn('showVoiceMic') ? (
                <DraggableCanvasNode
                  elKey="showVoiceMic"
                  pos={elementPositions.showVoiceMic || DEFAULT_CANVAS_POS.showVoiceMic}
                  canvasW={canvasDims.w}
                  canvasH={canvasDims.h}
                  onMoveEnd={handleMoveElement}
                  onRemove={handleRemoveElement}
                >
                  <View style={[styles.canvasChip, { backgroundColor: accent, borderColor: accent }]}>
                    <Ionicons name="mic" size={12} color="#FFFFFF" />
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFFFFF' }}>Mic</Text>
                  </View>
                </DraggableCanvasNode>
              ) : null}

              {isElementOn('showRing') ? (
                <DraggableCanvasNode
                  elKey="showRing"
                  pos={elementPositions.showRing || DEFAULT_CANVAS_POS.showRing}
                  canvasW={canvasDims.w}
                  canvasH={canvasDims.h}
                  onMoveEnd={handleMoveElement}
                  onRemove={handleRemoveElement}
                >
                  <View style={[styles.canvasChip, { backgroundColor: palette.cardBg, borderColor: palette.border, padding: 4 }]}>
                    <MiniRing ratio={primaryProg.ratio} color={accent} text={palette.textMain} size={32} />
                  </View>
                </DraggableCanvasNode>
              ) : null}

              {isElementOn('showTasks') ? (
                <DraggableCanvasNode
                  elKey="showTasks"
                  pos={elementPositions.showTasks || DEFAULT_CANVAS_POS.showTasks}
                  canvasW={canvasDims.w}
                  canvasH={canvasDims.h}
                  onMoveEnd={handleMoveElement}
                  onRemove={handleRemoveElement}
                >
                  <View style={[styles.canvasChip, { backgroundColor: palette.cardBg, borderColor: palette.border, maxWidth: 150 }]}>
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#EF4444' }}>✕</Text>
                    <Text numberOfLines={1} style={{ fontSize: 9.5, fontWeight: '700', color: palette.textMain, flexShrink: 1 }}>
                      {activeTaskLabel}
                    </Text>
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#10B981' }}>✓</Text>
                  </View>
                </DraggableCanvasNode>
              ) : null}

              {isElementOn('showSmiley') ? (
                <DraggableCanvasNode
                  elKey="showSmiley"
                  pos={elementPositions.showSmiley || DEFAULT_CANVAS_POS.showSmiley}
                  canvasW={canvasDims.w}
                  canvasH={canvasDims.h}
                  onMoveEnd={handleMoveElement}
                  onRemove={handleRemoveElement}
                >
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setPreviewMood((m) => (m === 'happy' ? 'heart' : m === 'heart' ? 'sad' : 'happy'))}
                    style={[styles.canvasChip, { backgroundColor: palette.cardBg, borderColor: palette.border, padding: 3 }]}
                  >
                    <CompanionMascot companionId={companionId} mood={previewMood} accent={accent} size={32} />
                  </TouchableOpacity>
                </DraggableCanvasNode>
              ) : null}

              {isElementOn('showStickyNote') ? (
                <DraggableCanvasNode
                  elKey="showStickyNote"
                  pos={elementPositions.showStickyNote || DEFAULT_CANVAS_POS.showStickyNote}
                  canvasW={canvasDims.w}
                  canvasH={canvasDims.h}
                  onMoveEnd={handleMoveElement}
                  onRemove={handleRemoveElement}
                >
                  <View style={[styles.canvasChip, { backgroundColor: stickyStyle.color || '#FEF3C7', borderColor: '#D9770666' }]}>
                    <Ionicons name="document-text-outline" size={11} color="#92400E" />
                    <Text numberOfLines={1} style={{ fontSize: 9, fontWeight: '800', color: '#422006' }}>
                      Sticky Note
                    </Text>
                  </View>
                </DraggableCanvasNode>
              ) : null}

              {isElementOn('showWishes') ? (
                <DraggableCanvasNode
                  elKey="showWishes"
                  pos={elementPositions.showWishes || DEFAULT_CANVAS_POS.showWishes}
                  canvasW={canvasDims.w}
                  canvasH={canvasDims.h}
                  onMoveEnd={handleMoveElement}
                  onRemove={handleRemoveElement}
                >
                  <View
                    style={{
                      maxWidth: Math.max(180, canvasDims.w - 24),
                      backgroundColor: palette.tickerBg,
                      borderColor: palette.border,
                      borderWidth: 1,
                      borderRadius: 10,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                    }}
                  >
                    <Text numberOfLines={2} style={{ fontSize: 9, fontWeight: '800', color: palette.tickerText }}>
                      {wishLine}
                    </Text>
                  </View>
                </DraggableCanvasNode>
              ) : null}
            </>
          )}
        </View>

        <Text style={{ fontSize: 9.5, fontWeight: '700', color: theme.isDark ? '#94A3B8' : '#334155', marginTop: 5, textAlign: 'center' }}>
          Drag elements to snap-to-grid · drag outside to remove
        </Text>
      </View>

      {/* ========== HORIZONTAL ELEMENTS PALETTE ========== */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 48, flexGrow: 0, marginTop: 8 }}
        contentContainerStyle={{ paddingHorizontal: 14, gap: 7, alignItems: 'center' }}
      >
        {PALETTE_ELEMENTS.map((el) => {
          const active = isElementOn(el.key);
          return (
            <TouchableOpacity
              key={el.key}
              onPress={() => toggleElement(el.key)}
              style={[
                styles.palettePill,
                {
                  backgroundColor: active ? accent : theme.surfaceElevated,
                  borderColor: active ? accent : theme.accentBorder,
                },
              ]}
            >
              <Ionicons name={el.icon} size={13} color={active ? '#FFFFFF' : theme.accent} />
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                {el.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ========== COMPACT TABBED DRAWER (ZERO LONG SCROLLS) ========== */}
      <ScrollView
        style={{ flex: 1, marginTop: 8 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'canvas' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Pin & Layout Presets</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              <NeuButton
                label="Pin Selected"
                variant="coral"
                size="sm"
                theme={theme}
                onPress={() => handlePinProvider(sizeMeta.provider)}
                style={{ flex: 1 }}
              />
              <NeuButton
                label="Reset Grid"
                size="sm"
                theme={theme}
                onPress={() => {
                  setElementPositions({ ...DEFAULT_CANVAS_POS });
                  showToast('Canvas positions reset');
                }}
              />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {WIDGET_LAYOUT_PRESETS.map((lp) => (
                <TouchableOpacity
                  key={lp.id}
                  onPress={() => {
                    setConfig((p) => ({
                      ...p,
                      layoutPreset: lp.id,
                      blockOrder: lp.blockOrder,
                      swapMiddleLR: lp.swapMiddleLR,
                      swapBottomLR: lp.swapBottomLR,
                    }));
                    showToast(`${lp.label} applied`);
                  }}
                  style={[styles.gridChip, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.text }}>{lp.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </NeuCard>
        ) : null}

        {activeTab === 'elements' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Toggle Widget Elements</Text>
            {PALETTE_ELEMENTS.map((el) => (
              <View key={el.key} style={styles.toggleRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name={el.icon} size={15} color={theme.accent} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>{el.label}</Text>
                </View>
                <NeuToggle
                  value={isElementOn(el.key)}
                  onValueChange={() => toggleElement(el.key)}
                  theme={theme}
                />
              </View>
            ))}
          </NeuCard>
        ) : null}

        {activeTab === 'photo' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>
              Smart Crop ({sizeMeta.label} → {sizeMeta.aspect[0]}:{sizeMeta.aspect[1]} · {sizeMeta.targetPx.width}×{sizeMeta.targetPx.height}px)
            </Text>
            <Text style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 10 }}>
              Aspect ratio locks automatically to match the selected widget size with zero stretching.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <NeuButton
                label={bgPhotoUri ? 'Change & Crop Photo' : 'Pick & Crop Photo'}
                variant="coral"
                size="sm"
                theme={theme}
                onPress={handlePickSmartCroppedPhoto}
                style={{ flex: 1 }}
              />
              {bgPhotoUri ? (
                <NeuButton
                  label="Clear"
                  size="sm"
                  theme={theme}
                  onPress={() => {
                    setBgPhotoUri('');
                    if (surfaceStyle === 'custom_photo') setSurfaceStyle('minimal_ivory');
                  }}
                />
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {[
                { id: 'dark', label: 'Dark Scrim' },
                { id: 'light', label: 'Light Frost' },
              ].map((ov) => (
                <TouchableOpacity
                  key={ov.id}
                  onPress={() => setBgOverlayMode(ov.id)}
                  style={[
                    styles.gridChip,
                    { flex: 1, backgroundColor: bgOverlayMode === ov.id ? accent : theme.trackBg },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: bgOverlayMode === ov.id ? '#FFFFFF' : theme.text }}>
                    {ov.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>Overlay Opacity</Text>
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: accent }}>
                {Math.round(bgOverlayOpacity * 100)}%
              </Text>
            </View>
            <View
              onLayout={(e) => { sliderWRef.current = e.nativeEvent.layout.width; }}
              {...overlaySlider.panHandlers}
              style={{ height: 24, justifyContent: 'center' }}
            >
              <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 10, width: '100%' }}>
                <View style={{ height: '100%', width: `${Math.round(sliderPct * 100)}%`, backgroundColor: accent, borderRadius: 999 }} />
              </NeuRecessed>
            </View>
          </NeuCard>
        ) : null}

        {activeTab === 'style' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Surface Theme & Harmonies</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 7 }}>
                {WIDGET_SURFACE_STYLES.filter((st) => st.id !== 'custom_photo').map((st) => {
                  const sel = surfaceStyle === st.id;
                  return (
                    <TouchableOpacity
                      key={st.id}
                      onPress={() => {
                        setSurfaceStyle(st.id);
                        setConfig((p) => ({ ...p, customAccent: st.accent }));
                      }}
                      style={[
                        styles.gridChip,
                        {
                          backgroundColor: sel ? st.accent : theme.trackBg,
                          borderColor: sel ? st.accent : theme.accentBorder,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                        {st.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Color Harmonies</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {WIDGET_COLOR_HARMONIES.map((h) => (
                  <TouchableOpacity
                    key={h.id}
                    onPress={() => setConfig((p) => ({ ...p, proColors: h.colors, customAccent: h.colors.accent }))}
                    style={[styles.gridChip, { backgroundColor: h.colors.bg, borderColor: h.colors.accent }]}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: h.colors.textMain }}>{h.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Opacity & Corner Radius</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
              {WIDGET_OPACITY_PRESETS.map((op) => (
                <TouchableOpacity
                  key={op.id}
                  onPress={() => setConfig((p) => ({ ...p, opacity: op.value }))}
                  style={[styles.gridChip, { flex: 1, backgroundColor: Math.abs(opacityVal - op.value) < 0.04 ? accent : theme.trackBg }]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: Math.abs(opacityVal - op.value) < 0.04 ? '#FFFFFF' : theme.text }}>
                    {op.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {WIDGET_RADIUS_PRESETS.map((rd) => (
                <TouchableOpacity
                  key={rd.id}
                  onPress={() => setConfig((p) => ({ ...p, cornerRadius: rd.value }))}
                  style={[styles.gridChip, { flex: 1, backgroundColor: Number(config.cornerRadius || 24) === rd.value ? accent : theme.trackBg }]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: Number(config.cornerRadius || 24) === rd.value ? '#FFFFFF' : theme.text }}>
                    {rd.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </NeuCard>
        ) : null}

        {activeTab === 'wishes' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>Show Daily Wishes</Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                  Offline occasion & weekday greetings on Home & Widget
                </Text>
              </View>
              <NeuToggle
                value={showWishesGlobal}
                onValueChange={(nextVal) => {
                  const next = Boolean(nextVal);
                  setShowWishesGlobal(next);
                  setConfig((p) => ({ ...p, showWishes: next, showTicker: next }));
                }}
                theme={theme}
              />
            </View>

            <View style={{ backgroundColor: palette.tickerBg, borderRadius: 12, padding: 10, marginVertical: 10, borderWidth: 1, borderColor: palette.border }}>
              <Text style={{ fontSize: 9.5, fontWeight: '800', color: theme.textMuted, marginBottom: 2 }}>
                TODAY&apos;S OFFLINE WISH ({dailyWish.occasionType.toUpperCase()})
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.tickerText }}>
                {wishLine}
              </Text>
            </View>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Custom Ticker Message (optional)</Text>
            <TextInput
              value={config.tickerText || ''}
              onChangeText={(txt) => setConfig((p) => ({ ...p, tickerText: txt }))}
              placeholder="Override regular weekday message..."
              placeholderTextColor={theme.textSoft}
              style={{
                backgroundColor: theme.trackBg,
                color: theme.text,
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 8,
                fontSize: 11.5,
                fontWeight: '600',
              }}
            />
          </NeuCard>
        ) : null}
      </ScrollView>

      {/* ========== 5 SHORT BOTTOM TABS ========== */}
      <View
        style={[
          styles.bottomTabs,
          {
            backgroundColor: theme.surfaceElevated,
            borderTopColor: theme.accentBorder,
            paddingBottom: Math.max(8, insets.bottom),
          },
        ]}
      >
        {STUDIO_TABS.map((tab) => {
          const sel = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={styles.bottomTabBtn}
            >
              <Ionicons name={tab.icon} size={18} color={sel ? accent : theme.textMuted} />
              <Text style={{ fontSize: 9.5, fontWeight: '800', color: sel ? accent : theme.textMuted, marginTop: 2 }}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ========== COMPACT STICKY NOTES CUSTOMIZATION POP-UP ========== */}
      <Modal visible={stickyMenuOpen} transparent animationType="fade" onRequestClose={() => setStickyMenuOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>Sticky Note Style</Text>
              <TouchableOpacity onPress={() => setStickyMenuOpen(false)}>
                <Ionicons name="close" size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Size Preset</Text>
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
                        width: sz.width,
                        height: sz.height,
                      }))
                    }
                    style={[styles.gridChip, { flex: 1, backgroundColor: sel ? accent : theme.trackBg }]}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>{sz.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Paper Texture & Shape</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {STICKY_MENU_STYLES.map((ps) => {
                  const sel = stickyStyle.paperStyle === ps.id;
                  return (
                    <TouchableOpacity
                      key={ps.id}
                      onPress={() => setStickyStyle((p) => ({ ...p, paperStyle: ps.id }))}
                      style={[styles.gridChip, { backgroundColor: sel ? accent : theme.trackBg }]}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>{ps.short}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Pastel Color</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              {STICKY_PAPER_COLORS.map((c) => (
                <TouchableOpacity
                  key={c.key}
                  onPress={() => setStickyStyle((p) => ({ ...p, color: c.hex }))}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: c.hex,
                    borderWidth: stickyStyle.color === c.hex ? 2.5 : 1,
                    borderColor: stickyStyle.color === c.hex ? accent : 'rgba(15,23,42,0.2)',
                  }}
                />
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <NeuButton
                label="Pin to Home Screen"
                variant="coral"
                size="sm"
                theme={theme}
                onPress={async () => {
                  setStickyMenuOpen(false);
                  await handlePinProvider('StickyNoteWidget');
                }}
                style={{ flex: 1 }}
              />
              <NeuButton
                label="Done"
                size="sm"
                theme={theme}
                onPress={async () => {
                  await persistAll();
                  setStickyMenuOpen(false);
                  showToast('Sticky style saved');
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6 },
  iconBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { fontSize: 17, fontWeight: '800' },
  pillBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, borderWidth: 1, marginRight: 6 },
  saveTopBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  toast: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginHorizontal: 14, marginBottom: 6, paddingVertical: 6, borderRadius: 10, backgroundColor: 'rgba(16,185,129,0.14)' },
  canvasStage: { marginHorizontal: 14, borderRadius: 20, padding: 10, borderWidth: 1 },
  sizeRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 8, flexWrap: 'wrap' },
  sizeChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  gridOverlay: { ...StyleSheet.absoluteFillObject },
  gridLineH: { position: 'absolute', left: 0, right: 0, borderTopWidth: 0.7, borderStyle: 'dashed', opacity: 0.45 },
  gridLineV: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: 0.7, borderStyle: 'dashed', opacity: 0.45 },
  canvasChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 10, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 5 },
  pillCircle: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  palettePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  secTitle: { fontSize: 13.5, fontWeight: '800', marginBottom: 8 },
  subLabel: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginBottom: 5 },
  gridChip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  bottomTabs: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 7 },
  bottomTabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', paddingHorizontal: 18 },
  modalCard: { borderRadius: 22, padding: 16, borderWidth: 1 },
});
