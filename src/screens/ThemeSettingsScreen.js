import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import AppLogoIcon from '../components/AppLogoIcon';
import ColorWheelPicker from '../components/ColorWheelPicker';
import CompanionMascot from '../components/CompanionMascot';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import { useApp } from '../context/AppContext';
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

const POPUP_PREVIEWS = [
  { mode: 'dance_peacock', label: 'Dance Peacock', icon: 'sparkles-outline' },
  { mode: 'thinking_peacock', label: 'Think Nudge', icon: 'bulb-outline' },
  { mode: 'heart_eyes', label: 'Heart Eyes', icon: 'heart-outline' },
  { mode: 'thumbs_up', label: 'Thumbs Up', icon: 'thumbs-up-outline' },
];

export default function ThemeSettingsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const {
    theme,
    themeModeSetting,
    effectiveBaseMode,
    cockpitMode,
    companionId,
    settings,
    applyAppearanceSettings,
    saveSettingValue,
    triggerCelebration,
    registerTourTarget,
  } = useApp();

  const [selectedCollection, setSelectedCollection] = useState('All');
  const [selectedCompanionCat, setSelectedCompanionCat] = useState('All');
  const [toastMsg, setToastMsg] = useState('');

  const filteredCompanions =
    selectedCompanionCat === 'All'
      ? COMPANION_OPTIONS
      : COMPANION_OPTIONS.filter((c) => c.category === selectedCompanionCat);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2000);
  };

  const visibleCollections =
    selectedCollection === 'All' ? THEME_COLLECTIONS : [selectedCollection];

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(28, insets.bottom + 24) },
        ]}
      >
        {/* Dedicated Header */}
        <View
          ref={(el) => registerTourTarget?.('theme_settings_header', el)}
          collapsable={false}
          style={styles.header}
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[
              styles.backBtn,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
            ]}
          >
            <Ionicons name="chevron-back" size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={styles.headerBrandSlot}>
            <AppLogoIcon size={34} theme={theme} animated={false} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>Theme Settings</Text>
            <Text style={{ fontSize: 11, color: theme.textMuted }}>
              {theme.colorThemeName} · {effectiveBaseMode.toUpperCase()}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('WidgetStudio')}
            style={[
              styles.jumpBtn,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
            ]}
          >
            <Ionicons name="grid-outline" size={13} color={theme.accent} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>Widgets →</Text>
          </TouchableOpacity>
        </View>

        {toastMsg ? (
          <View style={styles.toastBanner}>
            <Ionicons name="checkmark-circle" size={15} color="#10B981" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#10B981' }}>{toastMsg}</Text>
          </View>
        ) : null}

        {/* Live Active Element Preview Card — proves every tap updates instantly */}
        <NeuCard theme={theme} padding={13} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <CompanionMascot
              companionId={companionId}
              state="focus"
              accent={theme.accent}
              size={54}
              showPulseRing
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 9.5, fontWeight: '900', color: theme.accent, letterSpacing: 0.7 }}>
                LIVE ACTIVE PREVIEW
              </Text>
              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                {COMPANION_OPTIONS.find((c) => c.key === companionId)?.name || 'Study Buddy'}
              </Text>
              <Text style={{ fontSize: 10.5, fontWeight: '600', color: theme.textMuted }} numberOfLines={1}>
                {theme.colorThemeName} · {effectiveBaseMode.toUpperCase()} · {settings.home_card_style || 'neumorphic'} · {settings.home_density || 'spacious'}
              </Text>
            </View>
            <View
              style={{
                backgroundColor: '#10B981',
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 999,
              }}
            >
              <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFFFFF' }}>✓ LIVE</Text>
            </View>
          </View>
        </NeuCard>

        {/* 1. Realistic Animated Companion Mascot Picker + Pop-Up Previews */}
        <NeuCard theme={theme} radius={22} padding={14} style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 0 }]}>
              1. Learning Companion (Animated 3D)
            </Text>
            <TouchableOpacity
              onPress={() =>
                triggerCelebration({
                  title: 'Keep Going!',
                  subtitle: 'Your companion dances when you complete tasks!',
                  mode: companionId === 'peacock' ? 'dance_peacock' : 'heart_eyes',
                  companionId,
                  companionState: 'dance',
                  duration: 1850,
                })
              }
              style={[styles.miniPill, { backgroundColor: theme.accentSoft }]}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>
                Dance Test ✨
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 8 }}>
            {COMPANION_OPTIONS.length} transparent 3D mascots, birds, flowers, trees & heritage icons.
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {COMPANION_CATEGORIES.map((cat) => {
                const active = selectedCompanionCat === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setSelectedCompanionCat(cat)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? theme.accent : theme.trackBg,
                        borderColor: active ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: '800',
                        color: active ? '#FFFFFF' : theme.text,
                      }}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.companionGrid}>
            {filteredCompanions.map((comp) => {
              const sel = companionId === comp.key;
              return (
                <TouchableOpacity
                  key={comp.key}
                  activeOpacity={0.85}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    applyAppearanceSettings({
                      companion_id: comp.key,
                      color_theme: comp.defaultTheme,
                    });
                    showToast(`${comp.name} paired with matching palette!`);
                  }}
                  style={[
                    styles.companionTile,
                    {
                      backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <CompanionMascot
                    companionId={comp.key}
                    state={sel ? 'dance' : 'idle'}
                    accent={theme.accent}
                    size={52}
                    showPulseRing={sel}
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: sel ? theme.accent : theme.text,
                      marginTop: 4,
                    }}
                  >
                    {comp.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.accentBorderRecessed }}>
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.textMuted, marginBottom: 7 }}>
              PREVIEW MOTIVATIONAL POP-UPS
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {POPUP_PREVIEWS.map((p) => (
                <TouchableOpacity
                  key={p.mode}
                  onPress={() =>
                    triggerCelebration({
                      mode: p.mode,
                      duration: 1850,
                    })
                  }
                  style={[
                    styles.previewChip,
                    { backgroundColor: theme.trackBg, borderColor: theme.accentBorder },
                  ]}
                >
                  <Ionicons name={p.icon} size={13} color={theme.accent} />
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.text }}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </NeuCard>

        {/* 2. Base Surface Mode (Auto / Light / Dark / AMOLED Black) */}
        <NeuCard theme={theme} radius={22} padding={14} style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            2. Base Surface & OLED Battery
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {BASE_SURFACE_MODES.map((bm) => {
              const sel = themeModeSetting === bm.key;
              return (
                <TouchableOpacity
                  key={bm.key}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    applyAppearanceSettings({ theme_mode: bm.key });
                  }}
                  style={[
                    styles.surfaceBtn,
                    {
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Ionicons name={bm.icon} size={15} color={sel ? '#FFFFFF' : theme.accent} />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '800',
                      color: sel ? '#FFFFFF' : theme.text,
                    }}
                  >
                    {bm.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        {/* 3. Theme Collections (14 Palettes) + 60fps Color Wheel */}
        <NeuCard theme={theme} radius={22} padding={14} style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 6 }]}>
            3. Theme Collections & Color Wheel
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 12 }}
          >
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['All', ...THEME_COLLECTIONS].map((tab) => {
                const active = selectedCollection === tab;
                return (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setSelectedCollection(tab)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? theme.accent : theme.trackBg,
                        borderColor: active ? theme.accent : theme.accentBorderRecessed,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: active ? '#FFFFFF' : theme.text,
                      }}
                    >
                      {tab}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {visibleCollections.map((colName) => {
            const items = COLOR_THEMES.filter((c) => c.collection === colName);
            return (
              <View key={colName} style={{ marginBottom: 12 }}>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: theme.accent,
                    letterSpacing: 0.7,
                    marginBottom: 7,
                  }}
                >
                  {colName.toUpperCase()} COLLECTION
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                  {items.map((ct) => {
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
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 11,
                          paddingVertical: 7,
                          borderRadius: 999,
                          backgroundColor: sel ? hexToRgba(sw, 0.22) : theme.trackBg,
                          borderWidth: 1.5,
                          borderColor: sel ? sw : theme.accentBorderRecessed,
                        }}
                      >
                        <View
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 6,
                            backgroundColor: sw,
                          }}
                        />
                        <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>
                          {ct.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })}

          <View style={{ alignItems: 'center', paddingTop: 4 }}>
            <ColorWheelPicker
              size={164}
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
        </NeuCard>

        {/* 4. Home Cockpit Workflow Mode */}
        <NeuCard theme={theme} radius={22} padding={14} style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 4 }]}>
            4. Home Cockpit Workflow
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted, marginBottom: 10 }}>
            Prioritize exam prep, deep work, or Zen minimalism on Home.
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
                    styles.modeRow,
                    {
                      backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.modeIconWrap,
                      { backgroundColor: sel ? theme.accent : theme.surfaceElevated },
                    ]}
                  >
                    <Ionicons
                      name={cm.icon}
                      size={16}
                      color={sel ? '#FFFFFF' : theme.accent}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                      {cm.name}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 1 }}>
                      {cm.subtitle}
                    </Text>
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

        {/* 5. Card Feel & Spacing Density */}
        <NeuCard theme={theme} radius={22} padding={14} style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            5. Card Feel & Layout Density
          </Text>
          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Card Elevation Style</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
            {CARD_STYLES.map((cs) => {
              const sel = (settings.home_card_style || 'neumorphic') === cs.key;
              return (
                <TouchableOpacity
                  key={cs.key}
                  onPress={() => applyAppearanceSettings({ home_card_style: cs.key })}
                  style={[
                    styles.chipBtn,
                    {
                      flex: 1,
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '800',
                      color: sel ? '#FFFFFF' : theme.text,
                    }}
                    numberOfLines={1}
                  >
                    {cs.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: theme.textMuted }]}>Spacing Density</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {DENSITY_MODES.map((dm) => {
              const sel = (settings.home_density || 'spacious') === dm.key;
              return (
                <TouchableOpacity
                  key={dm.key}
                  onPress={() => applyAppearanceSettings({ home_density: dm.key })}
                  style={[
                    styles.chipBtn,
                    {
                      flex: 1,
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '800',
                      color: sel ? '#FFFFFF' : theme.text,
                    }}
                  >
                    {dm.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        <NeuButton
          label="Open Widget Studio →"
          variant="coral"
          theme={theme}
          onPress={() => navigation.navigate('WidgetStudio')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 10 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerBrandSlot: {
    padding: 2,
    flexShrink: 0,
  },
  title: { fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  jumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: '#10B981',
    marginBottom: 12,
  },
  card: { marginBottom: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  subLabel: { fontSize: 11, fontWeight: '700', marginBottom: 6 },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  companionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  companionTile: {
    width: '23%',
    minWidth: 72,
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  previewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  surfaceBtn: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1.2,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  modeIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
});
