import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import CompanionMascot from './CompanionMascot';
import { MOTIVATIONAL_POPUP_PRESETS } from '../assets/companionAssets';

const BURST_ITEMS = [
  { dx: -116, dy: -82, rot: '-20deg', glyph: '❤️' },
  { dx: 118, dy: -78, rot: '22deg', glyph: '✨' },
  { dx: -76, dy: -124, rot: '-14deg', glyph: '👍' },
  { dx: 76, dy: -122, rot: '16deg', glyph: '💖' },
  { dx: -136, dy: -22, rot: '-28deg', glyph: '⭐' },
  { dx: 138, dy: -24, rot: '26deg', glyph: '🔥' },
  { dx: -40, dy: -140, rot: '-10deg', glyph: '😍' },
  { dx: 44, dy: -136, rot: '12deg', glyph: '🎉' },
];

const THINK_ITEMS = [
  { dx: -102, dy: -88, rot: '-12deg', glyph: '💡' },
  { dx: 104, dy: -82, rot: '14deg', glyph: '🧠' },
  { dx: -64, dy: -122, rot: '-8deg', glyph: '✨' },
  { dx: 66, dy: -120, rot: '10deg', glyph: '📚' },
  { dx: -124, dy: -26, rot: '-18deg', glyph: '⚡' },
  { dx: 124, dy: -28, rot: '18deg', glyph: '🎯' },
];

const HEART_ITEMS = [
  { dx: -112, dy: -84, rot: '-16deg', glyph: '❤️' },
  { dx: 114, dy: -80, rot: '18deg', glyph: '💖' },
  { dx: -72, dy: -128, rot: '-10deg', glyph: '😍' },
  { dx: 74, dy: -124, rot: '14deg', glyph: '💕' },
  { dx: -132, dy: -24, rot: '-22deg', glyph: '💗' },
  { dx: 134, dy: -24, rot: '22deg', glyph: '✨' },
];

function resolvePreset(celebration) {
  const mode = String(celebration?.mode || 'dance_peacock').toLowerCase();
  if (mode === 'welcome') return MOTIVATIONAL_POPUP_PRESETS.welcome;
  if (mode === 'thinking' || mode === 'thinking_peacock' || mode === 'nudge') {
    return MOTIVATIONAL_POPUP_PRESETS.thinking_peacock;
  }
  if (mode === 'heart_eyes') return MOTIVATIONAL_POPUP_PRESETS.heart_eyes;
  if (mode === 'hearts_burst') return MOTIVATIONAL_POPUP_PRESETS.hearts_burst;
  if (mode === 'thumbs_up' || mode === 'water') return MOTIVATIONAL_POPUP_PRESETS.thumbs_up;
  if (mode === 'dance_spark' || mode === 'spark') return MOTIVATIONAL_POPUP_PRESETS.dance_spark;
  if (mode === 'milestone') return MOTIVATIONAL_POPUP_PRESETS.milestone;
  return MOTIVATIONAL_POPUP_PRESETS.dance_peacock;
}

/**
 * Reusable Lively "Positive Distraction to Learn" Motivational Pop-Up Overlay.
 * Lightweight native-driver animations (0 extra dependencies, minimal RAM).
 * Tap anywhere on the card to dismiss early.
 */
export default function CelebrationBurst({ celebration, theme }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [dismissedId, setDismissedId] = useState(null);

  const isVisible = Boolean(celebration?.visible) && celebration?.id !== dismissedId;

  useEffect(() => {
    if (!isVisible) return;
    anim.setValue(0);
    const dur =
      celebration.mode === 'welcome'
        ? 2100
        : celebration.mode === 'thinking' || celebration.mode === 'milestone'
          ? 2000
          : 1550;
    Animated.timing(anim, {
      toValue: 1,
      duration: dur,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [celebration?.id, isVisible, celebration?.mode, anim]);

  if (!isVisible) return null;

  const preset = resolvePreset(celebration);
  const accentColor = celebration.accent || theme?.accent || preset.accent;
  const isThinking = preset.id === 'thinking_peacock';
  const isHearts = preset.id === 'heart_eyes' || preset.id === 'hearts_burst';
  const particles = isThinking ? THINK_ITEMS : isHearts ? HEART_ITEMS : BURST_ITEMS;

  const cardScale = anim.interpolate({
    inputRange: [0, 0.14, 0.24, 0.82, 1],
    outputRange: [0.55, 1.06, 1, 1, 0.88],
  });
  const cardOpacity = anim.interpolate({
    inputRange: [0, 0.12, 0.82, 1],
    outputRange: [0, 1, 1, 0],
  });
  const cardLift = anim.interpolate({
    inputRange: [0, 0.18, 0.82, 1],
    outputRange: [26, 0, -4, -18],
  });

  const companionToShow = celebration.companionId || preset.companionId;
  const companionState = celebration.companionState || preset.state;

  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.anchor} pointerEvents="box-none">
        {particles.map((p, idx) => {
          const tx = anim.interpolate({
            inputRange: [0, 0.65, 1],
            outputRange: [0, p.dx * 0.9, p.dx * 1.12],
          });
          const ty = anim.interpolate({
            inputRange: [0, 0.55, 1],
            outputRange: [0, p.dy * 0.9, p.dy * 0.9 + 34],
          });
          const op = anim.interpolate({
            inputRange: [0, 0.12, 0.65, 1],
            outputRange: [0, 1, 0.92, 0],
          });
          const sc = anim.interpolate({
            inputRange: [0, 0.2, 0.65, 1],
            outputRange: [0.4, 1.18, 0.96, 0.65],
          });
          return (
            <Animated.View
              key={`${celebration.id}-p-${idx}`}
              pointerEvents="none"
              style={[
                styles.particle,
                {
                  opacity: op,
                  transform: [
                    { translateX: tx },
                    { translateY: ty },
                    { rotate: p.rot },
                    { scale: sc },
                  ],
                },
              ]}
            >
              <Text style={styles.glyphText}>{p.glyph}</Text>
            </Animated.View>
          );
        })}

        <Pressable onPress={() => setDismissedId(celebration.id)}>
          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: theme?.surfaceElevated || '#FFFFFF',
                borderColor: accentColor,
                opacity: cardOpacity,
                transform: [{ translateY: cardLift }, { scale: cardScale }],
              },
            ]}
          >
            <View
              style={[
                styles.mascotWrap,
                { backgroundColor: theme?.trackBg || 'rgba(15,23,42,0.06)' },
              ]}
            >
              <CompanionMascot
                companionId={companionToShow}
                state={companionState}
                mood={isHearts ? 'heart' : isThinking ? 'thinking' : 'happy'}
                accent={accentColor}
                size={68}
                showPulseRing
                showMoodBadge
              />
            </View>

            <View style={{ flexShrink: 1, maxWidth: 205 }}>
              <View style={styles.kickerRow}>
                <Text style={styles.emojiChip}>{preset.emojiBadge}</Text>
                <Text style={[styles.kicker, { color: accentColor }]}>
                  {isThinking ? 'POSITIVE NUDGE' : 'MOMENTUM BOOST'}
                </Text>
              </View>
              <Text style={[styles.title, { color: theme?.text || '#0F172A' }]} numberOfLines={2}>
                {celebration.title || preset.defaultTitle}
              </Text>
              <Text style={[styles.sub, { color: theme?.textMuted || '#64748B' }]} numberOfLines={2}>
                {celebration.subtitle || preset.defaultSubtitle}
              </Text>
            </View>
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 260,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  anchor: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {
    position: 'absolute',
  },
  glyphText: {
    fontSize: 22,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 26,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 16,
  },
  mascotWrap: {
    width: 74,
    height: 74,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  emojiChip: {
    fontSize: 13,
  },
  kicker: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
    lineHeight: 15.5,
  },
});
