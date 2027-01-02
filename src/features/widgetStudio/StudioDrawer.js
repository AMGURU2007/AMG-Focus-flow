/**
 * StudioDrawer — Compact top-tabbed customizer drawer (maxHeight 45%) for Widget Studio V2:
 * Layout | Elements | Icons | Style | Photo | Wishes.
 */
import React, { useMemo, useState } from 'react';
import {
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import ColorWheelPicker from '../../components/ColorWheelPicker';
import CompanionMascot from '../../components/CompanionMascot';
import NeuButton from '../../components/NeuButton';
import NeuCard from '../../components/NeuCard';
import NeuRecessed from '../../components/NeuRecessed';
import NeuToggle from '../../components/NeuToggle';
import {
  WIDGET_OPACITY_PRESETS,
  WIDGET_RADIUS_PRESETS,
} from '../../services/widgetBlocksService';
import { COMPANION_OPTIONS } from '../../theme/tokens';
import {
  WIDGET_COLOR_HARMONIES,
  WIDGET_LAYOUT_PRESETS,
  WIDGET_SURFACE_STYLES,
} from '../../widget/widgetBridge';
import { PALETTE_ELEMENTS } from './ElementsPalette';

export const STUDIO_TABS = [
  { id: 'layout', label: 'Layout', icon: 'grid-outline' },
  { id: 'elements', label: 'Elements', icon: 'add-circle-outline' },
  { id: 'icons', label: 'Icons', icon: 'happy-outline' },
  { id: 'style', label: 'Style', icon: 'color-palette-outline' },
  { id: 'photo', label: 'Photo', icon: 'crop-outline' },
  { id: 'wishes', label: 'Wishes', icon: 'sparkles-outline' },
];

const WIDGET_TEMPLATE_OPTIONS = [
  { id: 'classic', label: 'Classic' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'deep_focus', label: 'Deep Focus' },
  { id: 'split_note', label: 'Split Note' },
];

const COLOR_TARGETS = [
  { id: 'accent', label: 'Accent' },
  { id: 'bg', label: 'Background' },
  { id: 'textMain', label: 'Text' },
];

const MOOD_OPTIONS = [
  { id: 'happy', label: 'Happy', emoji: '😊' },
  { id: 'heart', label: 'Heart', emoji: '😍' },
  { id: 'sad', label: 'Calm', emoji: '😌' },
];

const TICKER_MODES = [
  { id: 'daily_wish', label: 'Daily Wish' },
  { id: 'daily_quote', label: 'Quote' },
  { id: 'single', label: 'Single' },
  { id: 'wrap', label: '2-Line' },
];

export default function StudioDrawer({
  activeTab,
  onSelectTab,
  bottomInset = 0,
  theme,
  palette,
  accent,
  sizeSpec,
  templateId = 'classic',
  onSelectTemplate,
  config,
  setConfig,
  surfaceStyle,
  setSurfaceStyle,
  bgPhotoUri,
  onPickPhoto,
  onClearPhoto,
  bgOverlayMode,
  setBgOverlayMode,
  bgOverlayOpacity,
  setBgOverlayOpacity,
  opacityVal,
  companionId,
  onSelectCompanion,
  previewMood = 'happy',
  onSelectMood,
  iconOverrides = {},
  onOpenIconPicker,
  onResetIconOverride,
  showColorWheel = false,
  onToggleColorWheel,
  showWishesGlobal,
  setShowWishesGlobal,
  dailyWish,
  wishLine,
  birthdayMMDD = '',
  anniversaryMMDD = '',
  birthdayPreview = '',
  anniversaryPreview = '',
  onChangeBirthday,
  onChangeAnniversary,
  isElementOn,
  onToggleElement,
  onPinSelected,
  onResetGrid,
  onShowToast,
}) {
  const [sliderW, setSliderW] = useState(240);
  const [colorTarget, setColorTarget] = useState('accent');

  const overlaySlider = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, sliderW)));
          setBgOverlayOpacity(Number((0.2 + r * 0.65).toFixed(2)));
        },
        onPanResponderMove: (e) => {
          const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, sliderW)));
          setBgOverlayOpacity(Number((0.2 + r * 0.65).toFixed(2)));
        },
      }),
    [setBgOverlayOpacity, sliderW]
  );

  const sliderPct = Math.max(0, Math.min(1, (bgOverlayOpacity - 0.2) / 0.65));

  const currentWheelHex = useMemo(() => {
    const pro = config.proColors || {};
    if (colorTarget === 'bg') return pro.bg || palette.bg || '#EEF0F4';
    if (colorTarget === 'textMain') return pro.textMain || palette.textMain || '#1E222B';
    return pro.accent || config.customAccent || accent || '#FF5A36';
  }, [colorTarget, config.proColors, config.customAccent, palette.bg, palette.textMain, accent]);

  const handleWheelColorChange = (hex) => {
    setConfig((prev) => {
      const nextPro = { ...(prev.proColors || {}), [colorTarget]: hex };
      return {
        ...prev,
        proColors: nextPro,
        ...(colorTarget === 'accent' ? { customAccent: hex } : {}),
      };
    });
  };

  return (
    <View style={[styles.drawerWrap, { paddingBottom: Math.max(8, bottomInset) }]}>
      {/* Sticky Compact Top Tab Strip directly under preview */}
      <View
        style={[
          styles.topTabs,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.accentBorder,
          },
        ]}
      >
        {STUDIO_TABS.map((tab) => {
          const sel = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => onSelectTab(tab.id)}
              style={[
                styles.topTabBtn,
                sel && { backgroundColor: accent },
              ]}
            >
              <Ionicons name={tab.icon} size={13} color={sel ? '#FFFFFF' : theme.textMuted} />
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 9,
                  fontWeight: '800',
                  color: sel ? '#FFFFFF' : theme.textMuted,
                  marginTop: 1,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'layout' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Template &amp; Layout Presets</Text>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Widget Template</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {WIDGET_TEMPLATE_OPTIONS.map((tpl) => {
                const active = templateId === tpl.id;
                return (
                  <TouchableOpacity
                    key={tpl.id}
                    onPress={() => {
                      onSelectTemplate?.(tpl.id);
                      onShowToast?.(`Template: ${tpl.label}`);
                    }}
                    style={[
                      styles.gridChip,
                      {
                        flex: 1,
                        minWidth: '44%',
                        backgroundColor: active ? accent : theme.trackBg,
                        borderColor: active ? accent : theme.accentBorder,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {tpl.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              <NeuButton
                label="Pin Selected"
                variant="coral"
                size="sm"
                theme={theme}
                onPress={onPinSelected}
                style={{ flex: 1 }}
              />
              <NeuButton label="Reset to Default" size="sm" theme={theme} onPress={onResetGrid} />
            </View>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Block Arrangement Presets</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {WIDGET_LAYOUT_PRESETS.map((lp) => {
                const active = config.layoutPreset === lp.id;
                return (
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
                      onShowToast?.(`${lp.label} applied`);
                    }}
                    style={[
                      styles.gridChip,
                      {
                        backgroundColor: active ? accent : theme.trackBg,
                        borderColor: active ? accent : theme.accentBorder,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {lp.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </NeuCard>
        ) : null}

        {activeTab === 'elements' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Toggle Widget Elements</Text>
            {PALETTE_ELEMENTS.map((el) => {
              const ov = iconOverrides?.[el.key];
              return (
                <View key={el.key} style={styles.toggleRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {ov?.type === 'emoji' && ov.value ? (
                      <Text style={{ fontSize: 14 }}>{ov.value}</Text>
                    ) : (
                      <Ionicons
                        name={ov?.type === 'ion' && ov.value ? ov.value : el.icon}
                        size={15}
                        color={theme.accent}
                      />
                    )}
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>{el.label}</Text>
                  </View>
                  <NeuToggle value={isElementOn(el.key)} onValueChange={() => onToggleElement(el.key)} theme={theme} />
                </View>
              );
            })}
          </NeuCard>
        ) : null}

        {activeTab === 'icons' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Widget Icons &amp; Symbols</Text>
            <Text style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 8 }}>
              Customize any widget element with a crisp icon or emoji symbol.
            </Text>
            {PALETTE_ELEMENTS.map((el) => {
              const ov = iconOverrides?.[el.key];
              return (
                <View key={el.key} style={styles.toggleRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View
                      style={[
                        styles.iconPreviewBox,
                        { backgroundColor: theme.trackBg, borderColor: ov ? accent : theme.border },
                      ]}
                    >
                      {ov?.type === 'emoji' && ov.value ? (
                        <Text style={{ fontSize: 15 }}>{ov.value}</Text>
                      ) : (
                        <Ionicons
                          name={ov?.type === 'ion' && ov.value ? ov.value : el.icon}
                          size={15}
                          color={accent}
                        />
                      )}
                    </View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>{el.label}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {ov ? (
                      <TouchableOpacity
                        onPress={() => onResetIconOverride?.(el.key)}
                        style={[styles.miniBtn, { backgroundColor: theme.trackBg, borderColor: theme.border }]}
                      >
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: theme.textMuted }}>Reset</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => onOpenIconPicker?.(el.key)}
                      style={[styles.miniBtn, { backgroundColor: accent, borderColor: accent }]}
                    >
                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFFFFF' }}>Pick Icon</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </NeuCard>
        ) : null}

        {activeTab === 'style' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>Surface, Colors &amp; Companion</Text>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Surface Theme</Text>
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

            {/* Restored Custom Color Wheel (Accent / Bg / Text -> config.proColors) */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={[styles.subLabel, { color: theme.textMuted, marginBottom: 0 }]}>Custom Color Wheel</Text>
              <TouchableOpacity
                onPress={() => onToggleColorWheel?.()}
                style={[
                  styles.miniBtn,
                  {
                    backgroundColor: showColorWheel ? accent : theme.trackBg,
                    borderColor: theme.accentBorder,
                  },
                ]}
              >
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: showColorWheel ? '#FFFFFF' : theme.text }}>
                  {showColorWheel ? 'Hide Wheel' : 'Open Wheel'}
                </Text>
              </TouchableOpacity>
            </View>
            {showColorWheel ? (
              <View style={{ marginBottom: 10, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', gap: 6, width: '100%', marginBottom: 8 }}>
                  {COLOR_TARGETS.map((ct) => {
                    const sel = colorTarget === ct.id;
                    return (
                      <TouchableOpacity
                        key={ct.id}
                        onPress={() => setColorTarget(ct.id)}
                        style={[
                          styles.gridChip,
                          {
                            flex: 1,
                            backgroundColor: sel ? accent : theme.trackBg,
                            borderColor: sel ? accent : theme.accentBorder,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                          {ct.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <ColorWheelPicker
                  key={colorTarget}
                  size={136}
                  color={currentWheelHex}
                  theme={theme}
                  onColorChange={handleWheelColorChange}
                />
              </View>
            ) : null}

            {/* Restored Companion & Mood Picker */}
            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Companion &amp; Mood</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {COMPANION_OPTIONS.map((comp) => {
                  const sel = companionId === comp.key;
                  return (
                    <TouchableOpacity
                      key={comp.key}
                      onPress={() => onSelectCompanion?.(comp.key)}
                      style={[
                        styles.compChip,
                        {
                          backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                          borderColor: sel ? accent : theme.border,
                        },
                      ]}
                    >
                      <CompanionMascot companionId={comp.key} mood={previewMood} accent={accent} size={26} />
                      <Text style={{ fontSize: 8.5, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                        {comp.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {MOOD_OPTIONS.map((m) => {
                const sel = previewMood === m.id;
                return (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => onSelectMood?.(m.id)}
                    style={[
                      styles.gridChip,
                      {
                        flex: 1,
                        backgroundColor: sel ? accent : theme.trackBg,
                        borderColor: sel ? accent : theme.accentBorder,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {m.emoji} {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Opacity &amp; Corner Radius</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
              {WIDGET_OPACITY_PRESETS.map((op) => (
                <TouchableOpacity
                  key={op.id}
                  onPress={() => setConfig((p) => ({ ...p, opacity: op.value }))}
                  style={[
                    styles.gridChip,
                    { flex: 1, backgroundColor: Math.abs(opacityVal - op.value) < 0.04 ? accent : theme.trackBg },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: Math.abs(opacityVal - op.value) < 0.04 ? '#FFFFFF' : theme.text,
                    }}
                  >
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
                  style={[
                    styles.gridChip,
                    {
                      flex: 1,
                      backgroundColor: Number(config.cornerRadius || 24) === rd.value ? accent : theme.trackBg,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: Number(config.cornerRadius || 24) === rd.value ? '#FFFFFF' : theme.text,
                    }}
                  >
                    {rd.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </NeuCard>
        ) : null}

        {activeTab === 'photo' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <Text style={[styles.secTitle, { color: theme.text }]}>
              Smart Crop ({sizeSpec.label} → {sizeSpec.aspect[0]}:{sizeSpec.aspect[1]} · {sizeSpec.targetPx.width}×{sizeSpec.targetPx.height}px)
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
                onPress={onPickPhoto}
                style={{ flex: 1 }}
              />
              {bgPhotoUri ? (
                <NeuButton label="Clear" size="sm" theme={theme} onPress={onClearPhoto} />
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
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '800',
                      color: bgOverlayMode === ov.id ? '#FFFFFF' : theme.text,
                    }}
                  >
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
              onLayout={(e) => {
                setSliderW(Math.max(1, e.nativeEvent.layout.width));
              }}
              {...overlaySlider.panHandlers}
              style={{ height: 24, justifyContent: 'center' }}
            >
              <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 10, width: '100%' }}>
                <View
                  style={{
                    height: '100%',
                    width: `${Math.round(sliderPct * 100)}%`,
                    backgroundColor: accent,
                    borderRadius: 999,
                  }}
                />
              </NeuRecessed>
            </View>
          </NeuCard>
        ) : null}

        {activeTab === 'wishes' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>Show Daily Wishes</Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                  Synced with Settings · offline greetings on Home &amp; Widget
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

            <View
              style={{
                backgroundColor: palette.tickerBg,
                borderRadius: 12,
                padding: 10,
                marginVertical: 8,
                borderWidth: 1,
                borderColor: palette.border,
              }}
            >
              <Text style={{ fontSize: 9.5, fontWeight: '800', color: theme.textMuted, marginBottom: 2 }}>
                TODAY&apos;S OFFLINE WISH ({dailyWish.occasionType.toUpperCase()})
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '800', color: palette.tickerText }}>{wishLine}</Text>
            </View>

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Ticker Mode</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {TICKER_MODES.map((tm) => {
                const active = (config.tickerMode || 'single') === tm.id;
                return (
                  <TouchableOpacity
                    key={tm.id}
                    onPress={() => {
                      setConfig((p) => ({ ...p, tickerMode: tm.id }));
                      onShowToast?.(`Ticker: ${tm.label}`);
                    }}
                    style={[
                      styles.gridChip,
                      {
                        flex: 1,
                        backgroundColor: active ? accent : theme.trackBg,
                        borderColor: active ? accent : theme.accentBorder,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.text }}>
                      {tm.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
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
                marginBottom: 10,
              }}
            />

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Birthday &amp; Anniversary Preview (MM-DD)</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9.5, fontWeight: '700', color: theme.textMuted, marginBottom: 3 }}>
                  Birthday
                </Text>
                <TextInput
                  value={birthdayMMDD}
                  onChangeText={onChangeBirthday}
                  placeholder="08-14"
                  placeholderTextColor={theme.textSoft}
                  style={{
                    backgroundColor: theme.trackBg,
                    color: theme.text,
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    fontSize: 11.5,
                    fontWeight: '700',
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9.5, fontWeight: '700', color: theme.textMuted, marginBottom: 3 }}>
                  Anniversary
                </Text>
                <TextInput
                  value={anniversaryMMDD}
                  onChangeText={onChangeAnniversary}
                  placeholder="12-02"
                  placeholderTextColor={theme.textSoft}
                  style={{
                    backgroundColor: theme.trackBg,
                    color: theme.text,
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    fontSize: 11.5,
                    fontWeight: '700',
                  }}
                />
              </View>
            </View>
            <View style={{ gap: 4 }}>
              {birthdayPreview ? (
                <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }} numberOfLines={2}>
                  Preview: {birthdayPreview}
                </Text>
              ) : null}
              {anniversaryPreview ? (
                <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }} numberOfLines={2}>
                  Preview: {anniversaryPreview}
                </Text>
              ) : null}
            </View>
          </NeuCard>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  drawerWrap: {
    flex: 1,
    maxHeight: '45%',
    marginTop: 8,
  },
  topTabs: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 3,
    borderRadius: 14,
    borderWidth: 1,
    gap: 2,
  },
  topTabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    borderRadius: 10,
  },
  secTitle: { fontSize: 13, fontWeight: '800', marginBottom: 8 },
  subLabel: { fontSize: 9.5, fontWeight: '800', textTransform: 'uppercase', marginBottom: 5 },
  gridChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  iconPreviewBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  compChip: {
    width: 64,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
});
