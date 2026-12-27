import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SvgXml } from 'react-native-svg';
import { buildCompanionSvg } from '../services/companionSvgFactory';

/**
 * 60fps Action-Reactive Vector Companion Mascot
 * Zero static PNG/JPG images — responds dynamically to real user actions:
 *   - `focus`     : energetic floating bob + focused tilt rhythm
 *   - `celebrate` : bouncy jump + scale pop
 *   - `sad`       : gentle comforting droop
 *   - `break`     : slow serene breathing pulse
 *   - `idle`      : soft calm living hover
 */
function CompanionMascotBase({
  companionId = 'study_book',
  mood = 'happy',
  state = 'idle', // 'idle' | 'focus' | 'celebrate' | 'heart' | 'sad' | 'break'
  accent = '#FF5A36',
  size = 54,
  onPress,
  showPulseRing = false,
  style,
}) {
  const floatY = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const ringScale = useRef(new Animated.Value(0.95)).current;

  const effState =
    mood === 'sad'
      ? 'sad'
      : mood === 'heart' || state === 'celebrate' || state === 'heart'
        ? 'celebrate'
        : state;

  useEffect(() => {
    floatY.stopAnimation();
    tilt.stopAnimation();
    ringScale.stopAnimation();

    let loop;
    if (effState === 'celebrate') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(floatY, { toValue: -7, duration: 240, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 1, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(floatY, { toValue: 0, duration: 240, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -1, duration: 240, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ])
      );
    } else if (effState === 'focus') {
      loop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(floatY, { toValue: -4.5, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(floatY, { toValue: 0.5, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(tilt, { toValue: 0.55, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: -0.55, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(ringScale, { toValue: 1.12, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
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
          Animated.timing(floatY, { toValue: -2.8, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(floatY, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
    }

    loop.start();
    return () => loop.stop();
  }, [effState, floatY, tilt, ringScale]);

  const xml = useMemo(
    () =>
      buildCompanionSvg({
        companionId,
        mood,
        state: effState,
        accent,
        size,
      }),
    [companionId, mood, effState, accent, size]
  );

  const rotate = tilt.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-6deg', '6deg'],
  });

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.sequence([
      Animated.spring(pressScale, { toValue: 0.84, useNativeDriver: true, speed: 50 }),
      Animated.spring(pressScale, { toValue: 1.08, useNativeDriver: true, friction: 3, tension: 180 }),
      Animated.spring(pressScale, { toValue: 1, useNativeDriver: true, friction: 5 }),
    ]).start();
    onPress?.();
  };

  return (
    <Pressable onPress={handlePress} style={[styles.wrap, style]} hitSlop={8}>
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
              opacity: effState === 'focus' || effState === 'celebrate' ? 0.55 : 0.22,
              transform: [{ scale: ringScale }],
            },
          ]}
        />
      ) : null}
      <Animated.View
        style={{
          width: size,
          height: size,
          transform: [
            { translateY: floatY },
            { rotate },
            { scale: pressScale },
          ],
        }}
      >
        <SvgXml xml={xml} width={size} height={size} />
      </Animated.View>
    </Pressable>
  );
}

const CompanionMascot = React.memo(CompanionMascotBase);
export default CompanionMascot;

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
});
