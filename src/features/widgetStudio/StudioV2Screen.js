/**
 * StudioV2Screen — Canva-style Widget Studio V2 (feature-flagged via `ff_studio_v2`).
 * Composes CanvasBoard + ElementsPalette + StudioDrawer and persists layout to
 * `widget_layout_v2_json` alongside the existing widget settings keys.
 */
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import AppLogoIcon from '../../components/AppLogoIcon';
import NeuButton from '../../components/NeuButton';
import NeuCard from '../../components/NeuCard';
import { useApp, useTimerSeconds } from '../../context/AppContext';
import { setWidgetNoteMapping } from '../../db/database';
import {
  buildWidgetActiveFeed,
  formatDateYYYYMMDD,
  formatTimeHHMM,
} from '../../services/taskWindowEngine';
import {
  computeSevenDayGrowthSeries,
  resolveModularWidgetPalette,
} from '../../services/widgetBlocksService';
import { getDailyWish } from '../../utils/wishesEngine';
import {
  DEFAULT_WIDGET_CONFIG,
  buildWidgetSnapshot,
  pickPinnedStickyNote,
  pinAndroidWidget,
  refreshAllPinnedWidgetsFromDb,
} from '../../widget/widgetBridge';
import StickyStylePopup from '../stickyNotes/StickyStylePopup';
import CanvasBoard from './CanvasBoard';
import ElementsPalette, { PALETTE_ELEMENTS } from './ElementsPalette';
import IconSymbolPicker from './IconSymbolPicker';
import StudioDrawer from './StudioDrawer';
import { buildDefaultLayoutV2, clampCell, parseLayoutV2 } from './gridMath';
import { pickAndCropWidgetPhoto } from './photoCrop';
import { getWidgetSizeSpec } from './widgetSizeSpecs';

export default function StudioV2Screen({ navigation, widgetConfigMode = null }) {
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

  const initialSizeId = useMemo(() => {
    if (settings.widget_shape === 'pill_oneui') return '2x1';
    if (settings.widget_shape === 'compact_4x2') return '4x2';
    if (settings.widget_shape === 'square_2x2') return '2x2';
    return '4x3';
  }, [settings.widget_shape]);

  const [isEditing, setIsEditing] = useState(false);
  const [selectedElement, setSelectedElement] = useState(null);
  const [iconPickerKey, setIconPickerKey] = useState(null);
  const [showColorWheel, setShowColorWheel] = useState(false);
  const [activeTab, setActiveTab] = useState('layout');
  const [stickyMenuOpen, setStickyMenuOpen] = useState(false);
  const [toastBanner, setToastBanner] = useState('');

  const [templateId, setTemplateId] = useState(settings.widget_template_id || 'classic');
  const [previewSize, setPreviewSize] = useState(initialSizeId);
  const [shapeId, setShapeId] = useState(settings.widget_shape || 'card_4x3');
  const [surfaceStyle, setSurfaceStyle] = useState(settings.widget_surface_style || 'minimal_ivory');
  const [bgPhotoUri, setBgPhotoUri] = useState(settings.widget_bg_photo_uri || '');
  const [bgOverlayMode, setBgOverlayMode] = useState(settings.widget_bg_overlay_mode || 'dark');
  const [bgOverlayOpacity, setBgOverlayOpacity] = useState(() => {
    const v = Number(settings.widget_bg_overlay_opacity);
    return Number.isFinite(v) && v >= 0.2 && v <= 0.85 ? v : 0.52;
  });
  const [showWishesGlobal, setShowWishesGlobal] = useState(settings.show_wishes !== 'false');
  const [birthdayMMDD, setBirthdayMMDD] = useState(settings.user_birthday_mmdd || '');
  const [anniversaryMMDD, setAnniversaryMMDD] = useState(settings.user_anniversary_mmdd || '');
  const [previewMood, setPreviewMood] = useState(settings.smiley_mood || 'happy');

  const [config, setConfig] = useState(() => {
    try {
      return { ...DEFAULT_WIDGET_CONFIG, ...JSON.parse(settings.widget_config_json || '{}') };
    } catch {
      return { ...DEFAULT_WIDGET_CONFIG };
    }
  });

  const [layoutV2, setLayoutV2] = useState(() =>
    parseLayoutV2(settings.widget_layout_v2_json, initialSizeId)
  );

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

  const sizeSpec = getWidgetSizeSpec(previewSize);
  const proColors = config.proColors && typeof config.proColors === 'object' ? config.proColors : {};
  const accent = (proColors.accent || config.customAccent || theme.accent || '#FF5A36').slice(0, 7);
  const opacityVal = Number.isFinite(Number(config.opacity)) ? Number(config.opacity) : 0.92;
  const radiusVal =
    sizeSpec.id === '2x1'
      ? sizeSpec.cornerRadius
      : Math.max(14, Math.min(34, Number(config.cornerRadius) || sizeSpec.cornerRadius));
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

  const dailyWish = useMemo(
    () =>
      getDailyWish(new Date(), {
        country: settings.user_country || 'India',
        state: settings.user_state || 'Tamil Nadu',
        birthdayMMDD,
        anniversaryMMDD,
        userName: settings.user_name || '',
      }),
    [
      settings.user_country,
      settings.user_state,
      birthdayMMDD,
      anniversaryMMDD,
      settings.user_name,
    ]
  );

  const occasionPreviews = useMemo(() => {
    const today = new Date();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayMmDd = `${mm}-${dd}`;
    const bWish = getDailyWish(today, {
      birthdayMMDD: todayMmDd,
      userName: settings.user_name || '',
    });
    const aWish = getDailyWish(today, {
      anniversaryMMDD: todayMmDd,
      userName: settings.user_name || '',
    });
    return {
      birthday: bWish.text,
      anniversary: aWish.text,
    };
  }, [settings.user_name]);

  const liveFeed = useMemo(() => {
    const now = new Date();
    return buildWidgetActiveFeed(tasks, reminders, formatDateYYYYMMDD(now), formatTimeHHMM(now));
  }, [tasks, reminders]);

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

  const handleSelectSize = (nextSpec) => {
    setPreviewSize(nextSpec.id);
    setShapeId(nextSpec.shape);
    setLayoutV2((prev) => {
      const nextCells = {};
      Object.keys(prev.cells || {}).forEach((k) => {
        const entry = prev.cells[k] || { col: 0, row: 0 };
        const clamped = clampCell(entry.col, entry.row, nextSpec.cols, nextSpec.rows);
        nextCells[k] = { col: clamped.col, row: clamped.row };
      });
      return { version: 2, sizeId: nextSpec.id, cells: nextCells };
    });
  };

  const handlePickPhoto = async () => {
    try {
      const result = await pickAndCropWidgetPhoto(sizeSpec);
      if (result.permissionDenied) {
        Alert.alert('Photo Permission', 'Allow gallery access to choose a widget background photo.');
        return;
      }
      if (result.canceled || !result.uri) return;
      setBgPhotoUri(result.uri);
      setSurfaceStyle('custom_photo');
      showToast(
        `Cropped ${sizeSpec.aspect[0]}:${sizeSpec.aspect[1]} (${result.width}×${result.height}) for ${sizeSpec.label}`
      );
    } catch (err) {
      Alert.alert('Crop Error', err?.message || 'Could not pick photo.');
    }
  };

  const persistAll = async () => {
    const v2Payload = {
      version: 2,
      sizeId: sizeSpec.id,
      cells: layoutV2.cells,
      updatedAt: Date.now(),
    };
    const mergedCfg = { ...config, showWishes: showWishesGlobal };
    await saveSettingValue('widget_layout_v2_json', JSON.stringify(v2Payload));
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
    await saveSettingValue('user_birthday_mmdd', birthdayMMDD);
    await saveSettingValue('user_anniversary_mmdd', anniversaryMMDD);
    await refreshAllPinnedWidgetsFromDb();
  };

  const handleApplyAndRefresh = async () => {
    await persistAll();
    showToast('Widget updated!');
    if (widgetConfigMode?.renderWidget && widgetConfigMode?.widgetInfo) {
      try {
        const { FocusDashboardWidget } = require('../../widget/FocusDashboardWidget');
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
          growthData: computeSevenDayGrowthSeries(workLogs, tasks, new Date()),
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
    setLayoutV2((prev) => ({
      ...prev,
      sizeId: sizeSpec.id,
      cells: {
        ...prev.cells,
        [elKey]: { col: nextPos.col, row: nextPos.row },
      },
    }));
  };

  const handleRemoveElement = (elKey) => {
    if (elKey === 'showWishes') {
      setShowWishesGlobal(false);
      setConfig((p) => ({ ...p, showWishes: false, showTicker: false }));
    } else {
      setConfig((p) => ({ ...p, [elKey]: false }));
    }
    if (selectedElement === elKey) setSelectedElement(null);
    showToast('Element removed');
  };

  const handleSelectIconOverride = (elKey, override) => {
    setConfig((prev) => ({
      ...prev,
      iconOverrides: {
        ...(prev.iconOverrides || {}),
        [elKey]: override,
      },
    }));
    showToast('Icon updated');
  };

  const handleResetIconOverride = (elKey) => {
    setConfig((prev) => {
      const next = { ...(prev.iconOverrides || {}) };
      delete next[elKey];
      return { ...prev, iconOverrides: next };
    });
    showToast('Icon reset to default');
  };

  const handleToggleCustomize = async () => {
    if (isEditing) {
      await handleApplyAndRefresh();
      setIsEditing(false);
      setSelectedElement(null);
    } else {
      setIsEditing(true);
    }
  };

  const activeIconPickerMeta = PALETTE_ELEMENTS.find((el) => el.key === iconPickerKey);
  const iconOverrides = config.iconOverrides && typeof config.iconOverrides === 'object' ? config.iconOverrides : {};

  const isElementOn = (key) => {
    if (key === 'showWishes') return showWishesGlobal && config.showWishes !== false;
    if (key === 'showStickyNote') return Boolean(config.showStickyNote);
    return config[key] !== false;
  };

  const activeTaskLabel = liveFeed[0]?.title || 'Morning Focus Block';
  const wishLine = dailyWish?.text || '✨ Stay focused & steady today!';
  const primaryProg = analytics.monthlyPrimaryProgress || { loggedHours: '0.0', targetHours: 80, ratio: 0.4 };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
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
            {isEditing ? 'Tap element for Icon/Color · Drag to snap' : 'Pre-arranged live preview'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setStickyMenuOpen(true)}
          style={[styles.pillBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
        >
          <Ionicons name="document-text-outline" size={13} color={theme.accent} />
          <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>Sticky</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleToggleCustomize} style={[styles.saveTopBtn, { backgroundColor: accent }]}>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
            {isEditing ? 'Done' : 'Customize'}
          </Text>
        </TouchableOpacity>
      </View>

      {toastBanner ? (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={14} color="#10B981" />
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#10B981' }}>{toastBanner}</Text>
        </View>
      ) : null}

      <CanvasBoard
        editable={isEditing}
        selectedElement={selectedElement}
        onSelectElement={setSelectedElement}
        iconOverrides={iconOverrides}
        onOpenElementIcon={(elKey) => setIconPickerKey(elKey)}
        onOpenElementColor={() => {
          setActiveTab('style');
          setShowColorWheel(true);
        }}
        onRemoveSelected={handleRemoveElement}
        sizeSpec={sizeSpec}
        onSelectSize={handleSelectSize}
        theme={theme}
        palette={palette}
        accent={accent}
        radiusVal={radiusVal}
        usePhoto={usePhoto}
        bgPhotoUri={bgPhotoUri}
        bgOverlayMode={bgOverlayMode}
        bgOverlayOpacity={bgOverlayOpacity}
        cells={layoutV2.cells}
        isElementOn={isElementOn}
        onMoveElement={handleMoveElement}
        onRemoveElement={handleRemoveElement}
        activeTimer={activeTimer}
        activeTaskLabel={activeTaskLabel}
        primaryProg={primaryProg}
        wishLine={wishLine}
        companionId={companionId}
        previewMood={previewMood}
        onCycleMood={() => setPreviewMood((m) => (m === 'happy' ? 'heart' : m === 'heart' ? 'sad' : 'happy'))}
        stickyStyle={stickyStyle}
      />

      {isEditing ? (
        <>
          <ElementsPalette
            accent={accent}
            theme={theme}
            isElementOn={isElementOn}
            onToggle={toggleElement}
            iconOverrides={iconOverrides}
          />

          <StudioDrawer
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            bottomInset={insets.bottom}
            theme={theme}
            palette={palette}
            accent={accent}
            sizeSpec={sizeSpec}
            templateId={templateId}
            onSelectTemplate={setTemplateId}
            config={config}
            setConfig={setConfig}
            surfaceStyle={surfaceStyle}
            setSurfaceStyle={setSurfaceStyle}
            bgPhotoUri={bgPhotoUri}
            onPickPhoto={handlePickPhoto}
            onClearPhoto={() => {
              setBgPhotoUri('');
              if (surfaceStyle === 'custom_photo') setSurfaceStyle('minimal_ivory');
            }}
            bgOverlayMode={bgOverlayMode}
            setBgOverlayMode={setBgOverlayMode}
            bgOverlayOpacity={bgOverlayOpacity}
            setBgOverlayOpacity={setBgOverlayOpacity}
            opacityVal={opacityVal}
            companionId={companionId}
            onSelectCompanion={(nextKey) => {
              saveSettingValue('companion_id', nextKey);
              showToast('Companion updated');
            }}
            previewMood={previewMood}
            onSelectMood={setPreviewMood}
            iconOverrides={iconOverrides}
            onOpenIconPicker={(elKey) => setIconPickerKey(elKey)}
            onResetIconOverride={handleResetIconOverride}
            showColorWheel={showColorWheel}
            onToggleColorWheel={() => setShowColorWheel((v) => !v)}
            showWishesGlobal={showWishesGlobal}
            setShowWishesGlobal={(nextVal) => {
              const next = Boolean(nextVal);
              setShowWishesGlobal(next);
              saveSettingValue('show_wishes', next ? 'true' : 'false');
            }}
            dailyWish={dailyWish}
            wishLine={wishLine}
            birthdayMMDD={birthdayMMDD}
            anniversaryMMDD={anniversaryMMDD}
            birthdayPreview={occasionPreviews.birthday}
            anniversaryPreview={occasionPreviews.anniversary}
            onChangeBirthday={(v) => {
              setBirthdayMMDD(v);
              saveSettingValue('user_birthday_mmdd', v);
            }}
            onChangeAnniversary={(v) => {
              setAnniversaryMMDD(v);
              saveSettingValue('user_anniversary_mmdd', v);
            }}
            isElementOn={isElementOn}
            onToggleElement={toggleElement}
            onPinSelected={() => handlePinProvider(sizeSpec.provider)}
            onResetGrid={() => {
              setLayoutV2(buildDefaultLayoutV2(sizeSpec.id));
              showToast('Canvas grid reset');
            }}
            onShowToast={showToast}
          />
        </>
      ) : (
        <View style={styles.previewActions}>
          <NeuCard theme={theme} radius={18} padding={14}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, marginBottom: 4 }}>
              Ready to Pin ({sizeSpec.label})
            </Text>
            <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 12 }}>
              Your widget is pre-arranged with a balanced layout. Pin it immediately or tap Customize to edit icons, colors, and layout.
            </Text>
            <View style={{ gap: 8 }}>
              <NeuButton
                label="Pin to Home Screen"
                variant="coral"
                theme={theme}
                onPress={() => handlePinProvider(sizeSpec.provider)}
              />
              <NeuButton
                label="Customize Layout, Icons & Style"
                theme={theme}
                onPress={() => setIsEditing(true)}
              />
            </View>
          </NeuCard>
        </View>
      )}

      <IconSymbolPicker
        visible={Boolean(iconPickerKey)}
        onClose={() => setIconPickerKey(null)}
        theme={theme}
        accent={accent}
        elementLabel={activeIconPickerMeta?.label || 'Element'}
        currentOverride={iconPickerKey ? iconOverrides[iconPickerKey] : null}
        onSelect={(ov) => {
          if (iconPickerKey) handleSelectIconOverride(iconPickerKey, ov);
        }}
        onReset={() => {
          if (iconPickerKey) handleResetIconOverride(iconPickerKey);
        }}
      />

      <StickyStylePopup
        visible={stickyMenuOpen}
        onClose={() => setStickyMenuOpen(false)}
        styleValue={stickyStyle}
        onChangeStyle={setStickyStyle}
        onPinToHome={async () => {
          setStickyMenuOpen(false);
          await handlePinProvider('StickyNoteWidget');
        }}
        onDone={async () => {
          await persistAll();
          setStickyMenuOpen(false);
          showToast('Sticky style saved');
        }}
        theme={theme}
        accent={accent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6 },
  iconBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { fontSize: 17, fontWeight: '800' },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 6,
  },
  saveTopBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginHorizontal: 14,
    marginBottom: 6,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(16,185,129,0.14)',
  },
  previewActions: {
    paddingHorizontal: 14,
    marginTop: 14,
  },
});
