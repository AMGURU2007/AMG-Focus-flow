import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import ModeSwitcher from '../features/audienceMode/ModeSwitcher';
import { resolveAudienceMode } from '../features/audienceMode/audienceMode';
import { useApp } from '../context/AppContext';
import { requestNotificationPermissions } from '../services/notificationService';
import { COLOR_THEMES, getContrastTextColor, hexToRgba } from '../theme/tokens';

const { width: SCREEN_W } = Dimensions.get('window');

const PICKER_ACCENTS = COLOR_THEMES.slice(0, 4); // Coral Pulse, Sky Mist, Sage Mint, Lavender Silk

const SLIDES = [
  {
    key: 'focus',
    headline: 'Own your focus blocks',
    subtitle: 'Track studies, work, daily goals, and deep focus in one place.',
  },
  {
    key: 'tasks_notes',
    headline: 'Right task, right time',
    subtitle: 'See only what is due now and capture notes hands-free.',
  },
  {
    key: 'theme',
    headline: 'Make it yours',
    subtitle: 'Choose your theme and colors. You can change them anytime.',
  },
  {
    key: 'notifications',
    headline: 'You stay in charge',
    subtitle: 'Get smart pre-alerts before tasks and reminders are due.',
  },
];

function MiniVoiceBars({ color }) {
  const [anims] = useState(() => [0.35, 0.8, 1, 0.65, 0.4].map((v) => new Animated.Value(v)));

  useEffect(() => {
    const loops = anims.map((a, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(a, {
            toValue: idx % 2 === 0 ? 1 : 0.35,
            duration: 360 + idx * 70,
            useNativeDriver: false,
          }),
          Animated.timing(a, {
            toValue: idx % 2 === 0 ? 0.3 : 0.95,
            duration: 360 + idx * 70,
            useNativeDriver: false,
          }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [anims]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 16 }}>
      {anims.map((a, i) => (
        <Animated.View
          key={`mv-${i}`}
          style={{
            width: 3,
            borderRadius: 2,
            backgroundColor: color,
            height: a.interpolate({ inputRange: [0, 1], outputRange: [4, 15] }),
          }}
        />
      ))}
    </View>
  );
}

function SlidePhoneMockup({ slideKey, isActive, theme, notifOn, onToggleNotif }) {
  const [card1] = useState(() => new Animated.Value(0));
  const [card2] = useState(() => new Animated.Value(0));
  const [card3] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!isActive) return;
    card1.setValue(0);
    card2.setValue(0);
    card3.setValue(0);
    const makeAnim = (val) =>
      Animated.timing(val, {
        toValue: 1,
        duration: 460,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      });
    Animated.stagger(110, [makeAnim(card1), makeAnim(card2), makeAnim(card3)]).start();
  }, [isActive, card1, card2, card3]);

  const floatStyle = (val, baseRotate) => ({
    opacity: val,
    transform: [
      {
        translateY: val.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }),
      },
      {
        scale: val.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }),
      },
      { rotate: baseRotate },
    ],
  });

  const phoneCardBg = theme.surfaceElevated;
  const phoneBorder = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.1)';
  const fgOnAccent = getContrastTextColor(theme.accent);

  return (
    <View style={styles.mockupStage}>
      {/* Phone Frame */}
      <View
        style={[
          styles.phoneFrame,
          {
            backgroundColor: theme.surface,
            borderColor: phoneBorder,
            shadowColor: theme.isDark ? '#000' : theme.shadowDeep,
          },
        ]}
      >
        <View style={[styles.notch, { backgroundColor: theme.isDark ? '#0D0F13' : '#CBD5E1' }]} />
        <View style={styles.phoneScreenStub}>
          <View style={[styles.stubBar, { width: '56%', backgroundColor: theme.trackBg }]} />
          <View style={[styles.stubBar, { width: '38%', height: 8, backgroundColor: theme.trackBg }]} />
          <View style={[styles.stubBlock, { backgroundColor: theme.trackBg }]} />
          <View style={[styles.stubBlock, { height: 42, backgroundColor: theme.trackBg }]} />
        </View>
      </View>

      {/* 3 Layered, Slightly Tilted Floating Cards */}
      {slideKey === 'focus' ? (
        <>
          <Animated.View
            style={[
              styles.floatCard,
              styles.floatTopLeft,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card1, '-4deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: theme.accent }}>
                  ACTIVE TIMER
                </Text>
                <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 1 }}>
                  01:15:22
                </Text>
              </View>
              <View style={[styles.miniCircle, { backgroundColor: theme.accent }]}>
                <Ionicons name="pause" size={14} color={fgOnAccent} />
              </View>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatMidRight,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card2, '3.5deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.badgeIcon, { backgroundColor: theme.accentSoft }]}>
                <Ionicons name="hardware-chip-outline" size={15} color={theme.accent} />
              </View>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }}>
                  Internship
                </Text>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>
                  42.5 / 80h
                </Text>
              </View>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatBottomLeft,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card3, '-2.5deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="flame" size={16} color={theme.accent} />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                5-Day Streak
              </Text>
            </View>
          </Animated.View>
        </>
      ) : null}

      {slideKey === 'tasks_notes' ? (
        <>
          <Animated.View
            style={[
              styles.floatCard,
              styles.floatTopLeft,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card1, '-3.5deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.checkRing, { borderColor: theme.accent }]} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                  Revise OS Deadlocks
                </Text>
                <Text style={{ fontSize: 9.5, fontWeight: '700', color: theme.accent, marginTop: 1 }}>
                  Active Now · 10:00–12:00
                </Text>
              </View>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatMidRight,
              { backgroundColor: phoneCardBg, borderColor: '#10B981' },
              floatStyle(card2, '3.5deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.badgeIcon, { backgroundColor: 'rgba(16,185,129,0.16)' }]}>
                <Ionicons name="mic" size={15} color="#10B981" />
              </View>
              <View style={{ marginRight: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#10B981' }}>
                  Hearing...
                </Text>
                <Text style={{ fontSize: 9.5, color: theme.textMuted }}>
                  Voice note live
                </Text>
              </View>
              <MiniVoiceBars color="#10B981" />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatBottomLeft,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card3, '-2.5deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="notifications-outline" size={15} color={theme.accent} />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                Evening Alert · 6:00 PM
              </Text>
            </View>
          </Animated.View>
        </>
      ) : null}

      {slideKey === 'theme' ? (
        <>
          <Animated.View
            style={[
              styles.floatCard,
              styles.floatTopLeft,
              { backgroundColor: phoneCardBg, borderColor: theme.accent },
              floatStyle(card1, '-4deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.miniCircle, { backgroundColor: theme.accent }]}>
                <Ionicons name="color-palette" size={14} color={fgOnAccent} />
              </View>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }}>
                  Live Theme
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                  {theme.colorThemeName}
                </Text>
              </View>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatMidRight,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card2, '3deg'),
            ]}
          >
            <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted, marginBottom: 4 }}>
              Focus Progress
            </Text>
            <View style={[styles.miniProgressTrack, { backgroundColor: theme.trackBg }]}>
              <View style={{ width: '74%', height: '100%', backgroundColor: theme.accent, borderRadius: 6 }} />
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatBottomLeft,
              { backgroundColor: theme.accent, borderColor: theme.accent },
              floatStyle(card3, '-2deg'),
            ]}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: fgOnAccent }}>
              {theme.isDark ? 'Dark Surface Active' : 'Light Surface Active'}
            </Text>
          </Animated.View>
        </>
      ) : null}

      {slideKey === 'notifications' ? (
        <>
          <Animated.View
            style={[
              styles.floatCard,
              styles.floatTopLeft,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card1, '-4deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.badgeIcon, { backgroundColor: theme.accentSoft }]}>
                <Ionicons name="alarm" size={15} color={theme.accent} />
              </View>
              <View>
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                  30 min pre-alert
                </Text>
                <Text style={{ fontSize: 9.5, color: theme.textMuted }}>
                  Lab submission due 4:00 PM
                </Text>
              </View>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatMidRight,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card2, '3deg'),
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onToggleNotif}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                Smart Alerts
              </Text>
              <View
                style={[
                  styles.inlineSwitch,
                  { backgroundColor: notifOn ? theme.accent : theme.trackBg },
                ]}
              >
                <View
                  style={[
                    styles.inlineThumb,
                    {
                      backgroundColor: '#FFFFFF',
                      alignSelf: notifOn ? 'flex-end' : 'flex-start',
                    },
                  ]}
                />
              </View>
            </TouchableOpacity>
          </Animated.View>

          <Animated.View
            style={[
              styles.floatCard,
              styles.floatBottomLeft,
              { backgroundColor: phoneCardBg, borderColor: theme.accentBorder },
              floatStyle(card3, '-2.5deg'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="shield-checkmark" size={15} color="#10B981" />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                Private · No spam
              </Text>
            </View>
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

export default function OnboardingSlidesScreen({ onComplete }) {
  const insets = useSafeAreaInsets();
  const {
    theme,
    themeModeSetting,
    effectiveBaseMode,
    applyAppearanceSettings,
    settings,
    saveSettingValue,
  } = useApp();

  const [selectedAudience, setSelectedAudience] = useState(() =>
    resolveAudienceMode(settings)
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [notifTogglePreview, setNotifTogglePreview] = useState(true);
  const listRef = useRef(null);

  const isLast = activeIndex === SLIDES.length - 1;
  const fgOnAccent = getContrastTextColor(theme.accent);

  const goToSlide = (idx) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, idx));
    setActiveIndex(clamped);
    listRef.current?.scrollToIndex({ index: clamped, animated: true });
  };

  const handleEnableNotifications = async () => {
    if (notifTogglePreview) {
      await requestNotificationPermissions().catch(() => {});
    }
    onComplete();
  };

  const renderSlide = ({ item, index }) => (
    <View style={[styles.slide, { width: SCREEN_W }]}>
      <View style={styles.slideVisualArea}>
        <SlidePhoneMockup
          slideKey={item.key}
          isActive={activeIndex === index}
          theme={theme}
          notifOn={notifTogglePreview}
          onToggleNotif={() => setNotifTogglePreview((v) => !v)}
        />
      </View>

      {/* Interactive Theme Picker directly on Slide 3 */}
      {item.key === 'theme' ? (
        <View
          style={[
            styles.pickerCard,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <View style={styles.baseRow}>
            {[
              { key: 'light', label: 'Light', icon: 'sunny-outline' },
              { key: 'dark', label: 'Dark', icon: 'moon-outline' },
              { key: 'system', label: 'System', icon: 'contrast-outline' },
            ].map((m) => {
              const sel = themeModeSetting === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  activeOpacity={0.82}
                  onPress={() => applyAppearanceSettings({ theme_mode: m.key })}
                  style={[
                    styles.basePill,
                    {
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                    },
                  ]}
                >
                  <Ionicons
                    name={m.icon}
                    size={13}
                    color={sel ? fgOnAccent : theme.textMuted}
                  />
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '800',
                      color: sel ? fgOnAccent : theme.text,
                    }}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.swatchRow}>
            {PICKER_ACCENTS.map((preset) => {
              const sw = effectiveBaseMode === 'dark' ? preset.dark : preset.light;
              const sel = theme.colorThemeKey === preset.key;
              return (
                <TouchableOpacity
                  key={preset.key}
                  activeOpacity={0.82}
                  onPress={() =>
                    applyAppearanceSettings({
                      color_theme: preset.key,
                      custom_accent_hex: sw,
                    })
                  }
                  style={[
                    styles.accentChip,
                    {
                      backgroundColor: sel ? hexToRgba(sw, 0.2) : theme.trackBg,
                      borderColor: sel ? sw : 'transparent',
                    },
                  ]}
                >
                  <View style={[styles.accentDot, { backgroundColor: sw }]} />
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 10.5, fontWeight: '800', color: theme.text }}
                  >
                    {preset.name.split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* 1-tap Audience Mode Selector on Slide 1 (Student | Working Pro | Hybrid) */}
      {item.key === 'focus' ? (
        <View
          style={[
            styles.pickerCard,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.textMuted, marginBottom: 8, textTransform: 'uppercase' }}>
            Choose Your Mode
          </Text>
          <ModeSwitcher
            value={selectedAudience}
            theme={theme}
            foregroundOnAccent={fgOnAccent}
            onSelect={(nextAudience, nextCockpit) => {
              setSelectedAudience(nextAudience);
              saveSettingValue('audience_mode', nextAudience);
              saveSettingValue('cockpit_mode', nextCockpit);
            }}
          />
        </View>
      ) : null}

      {/* Bottom-left Bold Display Headline & 1-line Subtitle */}
      <View style={styles.textBlock}>
        <Text style={[styles.headline, { color: theme.text }]}>{item.headline}</Text>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>{item.subtitle}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} backgroundColor={theme.bg} />

      {/* Top-right Skip / Maybe later pill */}
      <View style={styles.topBar}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onComplete}
          style={[
            styles.skipPill,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <Text style={[styles.skipText, { color: theme.textMuted }]}>
            {isLast ? 'Maybe later' : 'Skip'}
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.key}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
          setActiveIndex(next);
        }}
        getItemLayout={(_, index) => ({
          length: SCREEN_W,
          offset: SCREEN_W * index,
          index,
        })}
      />

      {/* Bottom Controls */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(20, insets.bottom + 14) },
        ]}
      >
        {isLast ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleEnableNotifications}
            style={[
              styles.ctaFullBtn,
              { backgroundColor: theme.accent, shadowColor: theme.accent },
            ]}
          >
            <Ionicons name="notifications" size={18} color={fgOnAccent} />
            <Text style={[styles.ctaFullText, { color: fgOnAccent }]}>
              Turn on notifications
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.navRow}>
            {/* Expanding Capsule Progress Dots */}
            <View style={styles.dotsRow}>
              {SLIDES.map((s, idx) => {
                const active = idx === activeIndex;
                return (
                  <View
                    key={s.key}
                    style={[
                      styles.dot,
                      {
                        width: active ? 24 : 7,
                        backgroundColor: active ? theme.accent : theme.textSoft,
                        opacity: active ? 1 : 0.45,
                      },
                    ]}
                  />
                );
              })}
            </View>

            {/* Circular Arrow Next Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => goToSlide(activeIndex + 1)}
              accessibilityLabel="Next slide"
              style={[
                styles.nextCircle,
                { backgroundColor: theme.accent, shadowColor: theme.accent },
              ]}
            >
              <Ionicons name="arrow-forward" size={22} color={fgOnAccent} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  skipPill: {
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  skipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  slide: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  slideVisualArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 280,
  },
  mockupStage: {
    width: 288,
    height: 300,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  phoneFrame: {
    width: 176,
    height: 280,
    borderRadius: 34,
    borderWidth: 2,
    padding: 12,
    alignItems: 'center',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  notch: {
    width: 56,
    height: 6,
    borderRadius: 4,
    marginBottom: 16,
  },
  phoneScreenStub: {
    width: '100%',
    gap: 10,
    paddingTop: 6,
  },
  stubBar: {
    height: 12,
    borderRadius: 6,
  },
  stubBlock: {
    width: '100%',
    height: 64,
    borderRadius: 14,
  },
  floatCard: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 1.2,
    paddingHorizontal: 13,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 10,
  },
  floatTopLeft: {
    top: 26,
    left: -8,
    minWidth: 168,
  },
  floatMidRight: {
    top: 122,
    right: -12,
    minWidth: 146,
  },
  floatBottomLeft: {
    bottom: 26,
    left: 2,
  },
  miniCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRing: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  miniProgressTrack: {
    width: 122,
    height: 8,
    borderRadius: 6,
    overflow: 'hidden',
  },
  inlineSwitch: {
    width: 38,
    height: 22,
    borderRadius: 999,
    padding: 3,
    justifyContent: 'center',
  },
  inlineThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  pickerCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    marginBottom: 14,
  },
  baseRow: {
    flexDirection: 'row',
    gap: 8,
  },
  basePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 12,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 6,
  },
  accentChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 11,
    borderWidth: 1.5,
  },
  accentDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  textBlock: {
    paddingTop: 6,
    paddingBottom: 6,
  },
  headline: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    marginTop: 8,
    fontWeight: '500',
  },
  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  nextCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  ctaFullBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  ctaFullText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
