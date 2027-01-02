/**
 * StudioDrawer — 5 compact bottom tabs for Widget Studio V2:
 * Canvas | Elements | Photo & Crop | Style | Wishes.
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

import NeuButton from '../../components/NeuButton';
import NeuCard from '../../components/NeuCard';
import NeuRecessed from '../../components/NeuRecessed';
import NeuToggle from '../../components/NeuToggle';
import {
  WIDGET_OPACITY_PRESETS,
  WIDGET_RADIUS_PRESETS,
} from '../../services/widgetBlocksService';
import {
  WIDGET_COLOR_HARMONIES,
  WIDGET_LAYOUT_PRESETS,
  WIDGET_SURFACE_STYLES,
} from '../../widget/widgetBridge';
import { PALETTE_ELEMENTS } from './ElementsPalette';

export const STUDIO_TABS = [
  { id: 'canvas', label: 'Canvas', icon: 'apps-outline' },
  { id: 'elements', label: 'Elements', icon: 'add-circle-outline' },
  { id: 'photo', label: 'Photo & Crop', icon: 'crop-outline' },
  { id: 'style', label: 'Style', icon: 'color-palette-outline' },
  { id: 'wishes', label: 'Wishes', icon: 'sparkles-outline' },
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

  return (
    <>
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
                onPress={onPinSelected}
                style={{ flex: 1 }}
              />
              <NeuButton label="Reset Grid" size="sm" theme={theme} onPress={onResetGrid} />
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
                    onShowToast(`${lp.label} applied`);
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
                <NeuToggle value={isElementOn(el.key)} onValueChange={() => onToggleElement(el.key)} theme={theme} />
              </View>
            ))}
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

        {activeTab === 'wishes' ? (
          <NeuCard theme={theme} radius={18} padding={12}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>Show Daily Wishes</Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                  Synced with Settings · offline greetings on Home & Widget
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

            <Text style={[styles.subLabel, { color: theme.textMuted }]}>Birthday & Anniversary Preview (MM-DD)</Text>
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

      <View
        style={[
          styles.bottomTabs,
          {
            backgroundColor: theme.surfaceElevated,
            borderTopColor: theme.accentBorder,
            paddingBottom: Math.max(8, bottomInset),
          },
        ]}
      >
        {STUDIO_TABS.map((tab) => {
          const sel = activeTab === tab.id;
          return (
            <TouchableOpacity key={tab.id} onPress={() => onSelectTab(tab.id)} style={styles.bottomTabBtn}>
              <Ionicons name={tab.icon} size={18} color={sel ? accent : theme.textMuted} />
              <Text
                style={{
                  fontSize: 9.5,
                  fontWeight: '800',
                  color: sel ? accent : theme.textMuted,
                  marginTop: 2,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  secTitle: { fontSize: 13.5, fontWeight: '800', marginBottom: 8 },
  subLabel: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginBottom: 5 },
  gridChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  bottomTabs: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 7 },
  bottomTabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
