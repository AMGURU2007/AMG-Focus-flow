import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SvgXml } from 'react-native-svg';
import { getCompanionImageAsset } from '../assets/companionAssets';
import { buildCompanionSvg } from '../services/companionSvgFactory';

/**
 * Trees, flowers, temple architecture, and sacred heritage figures stay calm,
 * upright, and dignified (zero wild tilting or bouncing). Only playful mascots
 * and birds perform gentle motion unless explicitly in a celebration popup.
 */
const CALM_STATIC_COMPANIONS = new Set([
  'banyan_tree',
  'coconut_tree',
  'banana_tree',
  'palm_tree',
  'zen_lotus',
  'lotus_stem',
  'lotus_pond',
  'sunflower',
  'jasmine',
  'red_rose',
  'temple_gopuram',
  'saraswati',
  'krishna',
  'murugan',
  'custom_dp',
]);

function CompanionMascotBase({
  companionId = 'study_book',
  customDpUri = '',
  mood = 'happy',
  state = 'idle',
  accent = '#FF5A36',
  size = 54,
  onPress,
  showPulseRing = false,
  showMoodBadge = false,
  style,
}) {
  const floatY = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const danceX = useRef(new Animated.Value(0)).current;
  const danceScale = useRef(new Animated.Value(1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const ringScale = useRef(new Animated.Value(0.96)).current;

  const isCalm = CALM_STATIC_COMPANIONS.has(String(companionId || '').toLowerCase());
  const isCustomDp = String(companionId || '').toLowerCase() === 'custom_dp' && Boolean(customDpUri);

  const effState =
    mood === 'sad'
      ? 'sad'
      : mood === 'thinking' || state === 'thinking'
        ? 'thinking'
        : state === 'dance'
          ? 'dance'
          : mood === 'heart' || state === 'celebrate' || state === 'heart'
            ? 'celebrate'
            : state;

  useEffect(() => {
    floatY.stopAnimation();
    tilt.stopAnimation();
    danceX.stopAnimation();
    danceScale.stopAnimation();
    ringScale.stopAnimation();

    floatY.setValue(0);
    tilt.setValue(0);
    danceX.setValue(0);
    danceScale.setValue(1);
    ringScale.setValue(0.96);

    // Trees, flowers, temple, heritage figures & custom DP remain serene and stable!
    if (isCalm && effState !== 'celebrate' && effState !== 'dance') {
      if (showPulseRing && effState === 'focus') {
        const calmLoop = Animated.loop(
          Animated.sequence([
            Animated.timing(ringScale, { toValue: 1.07, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(ringScale, { toValue: 0.96, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ])
        );
        calmLoop.start();
        return () => calmLoop.stop();
      }
      return undefined;
    }

    let loop;
    if (effState === 'dance' && !isCalm) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(floatY, { toValue: -6, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: 3, duration: 260, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0.55, duration: 260, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: 0, duration: 240, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: 0, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: -6, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: -3, duration: 260, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -0.55, duration: 260, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: 0, duration: 240, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: 0, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (effState === 'celebrate' || effState === 'dance') {
      // Gentle upright joyful pop (no crooked rocking on calm icons/trees!)
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(floatY, { toValue: -4, duration: 360, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(floatY, { toValue: 0, duration: 360, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ])
      );
    } else if (effState === 'focus') {
      loop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(floatY, { toValue: -2.2, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(floatY, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(ringScale, { toValue: 1.09, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(ringScale, { toValue: 0.96, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (effState === 'thinking') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(floatY, { toValue: -2, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(floatY, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
    } else if (effState === 'sad') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(floatY, { toValue: 1.5, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(floatY, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
    } else {
      // Calm idle — subtle upright living hover for mascots, still for trees/flowers/heritage
      return undefined;
    }

    loop.start();
    return () => loop.stop();
  }, [effState, isCalm, showPulseRing, floatY, tilt, danceX, danceScale, ringScale]);

  const imgSource = useMemo(() => {
    if (isCustomDp) return { uri: customDpUri };
    return getCompanionImageAsset(companionId, effState, mood);
  }, [isCustomDp, customDpUri, companionId, effState, mood]);

  const xml = useMemo(
    () =>
      imgSource
        ? null
        : buildCompanionSvg({
            companionId,
            mood,
            state: effState,
            accent,
            size,
          }),
    [imgSource, companionId, mood, effState, accent, size]
  );

  const rotate = tilt.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-6deg', '6deg'],
  });

  const moodOverlayEmoji =
    mood === 'heart' || effState === 'celebrate'
      ? '😍'
      : effState === 'dance'
        ? '✨'
        : effState === 'thinking'
          ? '💡'
          : mood === 'sad'
            ? '😢'
            : null;

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.sequence([
      Animated.spring(pressScale, { toValue: 0.88, useNativeDriver: true, speed: 50 }),
      Animated.spring(pressScale, { toValue: 1.06, useNativeDriver: true, friction: 4, tension: 180 }),
      Animated.spring(pressScale, { toValue: 1, useNativeDriver: true, friction: 5 }),
    ]).start();
    onPress?.();
  };

  const content = (
    <>
      {showPulseRing ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            {
              width: size + 8,
              height: size + 8,
              borderRadius: (size + 8) / 2,
              borderColor: accent,
              opacity: effState === 'focus' || effState === 'celebrate' || effState === 'dance' ? 0.5 : 0.22,
              transform: [{ scale: ringScale }],
            },
          ]}
        />
      ) : null}
      <Animated.View
        pointerEvents="none"
        style={{
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: isCustomDp ? size / 2 : 0,
          overflow: isCustomDp ? 'hidden' : 'visible',
          transform: [
            { translateX: danceX },
            { translateY: floatY },
            { rotate },
            { scale: Animated.multiply(pressScale, danceScale) },
          ],
        }}
      >
        {imgSource ? (
          <Image
            source={imgSource}
            resizeMode={isCustomDp ? 'cover' : 'contain'}
            fadeDuration={0}
            style={{ width: size, height: size, borderRadius: isCustomDp ? size / 2 : 0 }}
          />
        ) : (
          <SvgXml xml={xml} width={size} height={size} />
        )}
      </Animated.View>
      {showMoodBadge && moodOverlayEmoji ? (
        <View pointerEvents="none" style={[styles.moodPill, { borderColor: accent }]}>
          <Text style={{ fontSize: Math.max(9, Math.round(size * 0.23)) }}>{moodOverlayEmoji}</Text>
        </View>
      ) : null}
    </>
  );

  if (typeof onPress !== 'function') {
    return (
      <View pointerEvents="none" style={[styles.wrap, style]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable onPress={handlePress} style={[styles.wrap, style]} hitSlop={8}>
      {content}
    </Pressable>
  );
}

const CompanionMascot = React.memo(CompanionMascotBase);
export default CompanionMascot;

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  moodPill: {
    position: 'absolute',
    top: -3,
    right: -4,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderWidth: 1,
    elevation: 3,
  },
});
