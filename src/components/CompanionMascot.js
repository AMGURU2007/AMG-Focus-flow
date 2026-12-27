import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SvgXml } from 'react-native-svg';
import { getCompanionImageAsset } from '../assets/companionAssets';
import { buildCompanionSvg } from '../services/companionSvgFactory';

/**
 * 60fps Action-Reactive Companion Mascot
 * Renders crisp transparent 256px 3D user-uploaded assets when available,
 * with pure SVG vector fallback for `focus_owl` and `zen_lotus`.
 * Ultra-light native-driver Animated loops (0 extra native modules, 0 RAM bloat):
 *   - `dance`     : joyful side-to-side bounce + playful tilt + micro scale pop
 *   - `celebrate` : energetic jump + scale pop
 *   - `focus`     : steady floating bob + focused tilt rhythm + pulsing aura
 *   - `thinking`  : curious gentle tilt + slow hover bob
 *   - `sad`       : gentle comforting droop
 *   - `break`     : serene slow breathing pulse
 *   - `idle`      : soft calm living hover
 */
function CompanionMascotBase({
  companionId = 'study_book',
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
  const ringScale = useRef(new Animated.Value(0.95)).current;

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

    danceX.setValue(0);
    danceScale.setValue(1);

    let loop;
    if (effState === 'dance') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(floatY, { toValue: -8, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: 4, duration: 220, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 1, duration: 220, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(danceScale, { toValue: 1.07, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: 0, duration: 210, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: 0, duration: 210, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0, duration: 210, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(danceScale, { toValue: 0.96, duration: 210, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: -8, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: -4, duration: 220, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -1, duration: 220, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(danceScale, { toValue: 1.07, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: 0, duration: 210, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(danceX, { toValue: 0, duration: 210, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0, duration: 210, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(danceScale, { toValue: 1, duration: 210, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (effState === 'celebrate') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(floatY, { toValue: -7, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0.85, duration: 250, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: 0, duration: 250, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -0.85, duration: 250, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (effState === 'thinking') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(floatY, { toValue: -3.5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0.65, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: 0.5, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -0.35, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (effState === 'focus') {
      loop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(floatY, { toValue: -4.2, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(floatY, { toValue: 0.5, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(tilt, { toValue: 0.45, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -0.45, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(ringScale, { toValue: 1.13, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(ringScale, { toValue: 0.96, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (effState === 'sad') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(floatY, { toValue: 2.5, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(floatY, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
    } else if (effState === 'break') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(ringScale, { toValue: 1.16, duration: 3600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(ringScale, { toValue: 0.92, duration: 3600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
    } else {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(floatY, { toValue: -2.6, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(floatY, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
    }

    loop.start();
    return () => loop.stop();
  }, [effState, floatY, tilt, danceX, danceScale, ringScale]);

  const imgSource = useMemo(
    () => getCompanionImageAsset(companionId, effState, mood),
    [companionId, effState, mood]
  );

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
    outputRange: ['-8deg', '8deg'],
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
      Animated.spring(pressScale, { toValue: 0.84, useNativeDriver: true, speed: 50 }),
      Animated.spring(pressScale, { toValue: 1.1, useNativeDriver: true, friction: 3, tension: 180 }),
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
              opacity: effState === 'focus' || effState === 'celebrate' || effState === 'dance' ? 0.55 : 0.22,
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
            resizeMode="contain"
            fadeDuration={0}
            style={{ width: size, height: size }}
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

  // When no `onPress` is supplied, render a non-intercepting View so parent TouchableOpacity
  // cards (Theme Settings, Live Theme Bar, Widget Studio) ALWAYS receive taps on the icon itself!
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
