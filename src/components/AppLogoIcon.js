import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

function AppLogoIconBase({
  size = 96,
  theme,
  showLabel = false,
  animated = true,
  pressed = false,
  forceOriginalColors = false,
}) {
  const isDark = Boolean(theme?.isDark);
  const isDefaultCoral =
    forceOriginalColors || !theme?.colorThemeKey || theme.colorThemeKey === 'coral';

  const accent = isDefaultCoral ? '#FF5A36' : theme?.accent || '#FF5A36';
  const stops = isDefaultCoral
    ? ['#FF9B82', '#FF5A36', '#E64422']
    : theme?.liquidStops || ['#FF9270', accent, '#E64422'];
  const greenStops = isDefaultCoral
    ? ['#34D399', '#10B981', '#059669']
    : [stops[0], stops[1], stops[2]];

  const outerBg = isDark ? '#1E2128' : '#EEF0F4';
  const outerHi = isDark ? '#2E333F' : '#FFFFFF';
  const outerSh = isDark ? '#111318' : '#D1D9E6';
  const grooveBg = isDark ? '#14161B' : '#E2E6EE';
  const centerDisc = isDark ? '#252932' : '#F6F8FB';
  const playDark = isDark ? '#F1F3F6' : '#1E222B';
  const handDark = isDark ? '#CBD5E1' : '#334155';
  const labelColor = isDark ? '#E2E8F0' : '#1E222B';

  const idSuffix = `${Math.round(size)}-${isDark ? 'd' : 'l'}`;

  // Face-centered animations only (zero spinning outer arcs!)
  const pressScale = useRef(new Animated.Value(1)).current;
  const breath = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const sheen = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(pressScale, {
      toValue: pressed ? 0.96 : 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [pressed, pressScale]);

  useEffect(() => {
    if (!animated) return undefined;

    // 1. Slow ambient breathing on central play-clock emblem (0.97 <-> 1.03 over ~3.2s)
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    // 2. Refined mechanical clock-hand sweep / tick centered on (100, 100)
    const sweepLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 0.25,
          duration: 1400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.delay(350),
        Animated.timing(sweep, {
          toValue: 0.5,
          duration: 1400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.delay(350),
        Animated.timing(sweep, {
          toValue: 0.75,
          duration: 1400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.delay(350),
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.delay(350),
      ])
    );

    // 3. Soft diagonal glass light sheen gliding across the circular face every ~4s
    const sheenLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sheen, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(2900),
        Animated.timing(sheen, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    breathLoop.start();
    sweepLoop.start();
    sheenLoop.start();

    return () => {
      breathLoop.stop();
      sweepLoop.stop();
      sheenLoop.stop();
    };
  }, [animated, breath, sweep, sheen]);

  const emblemScale = breath.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1.03],
  });
  const emblemOpacity = breath.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1],
  });
  const handRotate = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const sheenTranslate = sheen.interpolate({
    inputRange: [0, 1],
    outputRange: [-size * 1.1, size * 1.25],
  });
  const sheenOpacity = sheen.interpolate({
    inputRange: [0, 0.25, 0.75, 1],
    outputRange: [0, isDark ? 0.16 : 0.34, isDark ? 0.14 : 0.28, 0],
  });

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          flexShrink: 0,
          overflow: 'visible',
          transform: [{ scale: pressScale }],
        },
      ]}
    >
      {/* Anchored Sculpted Outer Ring + Dual-Color Static Progress Arc */}
      <Svg width={size} height={size} viewBox="-8 -8 216 216">
        <Defs>
          <LinearGradient id={`ringOuter-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={outerHi} />
            <Stop offset="100%" stopColor={outerSh} />
          </LinearGradient>
          <LinearGradient id={`primaryArc-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={stops[0]} />
            <Stop offset="50%" stopColor={stops[1]} />
            <Stop offset="100%" stopColor={stops[2]} />
          </LinearGradient>
          <LinearGradient id={`greenArc-${idSuffix}`} x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={greenStops[0]} />
            <Stop offset="55%" stopColor={greenStops[1]} />
            <Stop offset="100%" stopColor={greenStops[2]} />
          </LinearGradient>
        </Defs>

        {/* Outer sculpted neumorphic disc */}
        <Circle cx="100" cy="100" r="94" fill={`url(#ringOuter-${idSuffix})`} />
        <Circle cx="100" cy="100" r="88" fill={outerBg} />

        {/* Recessed circular progress groove */}
        <Circle
          cx="100"
          cy="100"
          r="72"
          fill="none"
          stroke={grooveBg}
          strokeWidth="18"
        />

        {/* Secondary emerald-green progress arc (elegantly anchored) */}
        <Path
          d="M 150.9 150.9 A 72 72 0 0 1 49.1 150.9"
          fill="none"
          stroke={`url(#greenArc-${idSuffix})`}
          strokeWidth="13"
          strokeLinecap="round"
        />

        {/* Primary theme-synced progress arc (elegantly anchored) */}
        <Path
          d="M 100 28 A 72 72 0 0 1 150.9 150.9"
          fill="none"
          stroke={`url(#primaryArc-${idSuffix})`}
          strokeWidth="13"
          strokeLinecap="round"
        />

        {/* Raised center watch disc */}
        <Circle cx="100" cy="100" r="54" fill={centerDisc} stroke={outerHi} strokeWidth="1.5" />
      </Svg>

      {/* Breathing central play-triangle emblem */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          animated && {
            opacity: emblemOpacity,
            transform: [{ scale: emblemScale }],
          },
        ]}
      >
        <Svg width={size} height={size} viewBox="-8 -8 216 216">
          <Path
            d="M 88 76 C 85 74 81 76.2 81 79.8 L 81 120.2 C 81 123.8 85 126 88 124 L 125 103.8 C 128 102 128 98 125 96.2 Z"
            fill={playDark}
          />
          <Circle cx="100" cy="100" r="10.5" fill={centerDisc} />
          {/* Secondary hour hand (stationary sleek poise) */}
          <Path
            d="M 100 100 L 118 87"
            stroke={handDark}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {showLabel ? (
            <SvgText
              x="100"
              y="141"
              fontSize="10"
              fontWeight="700"
              fill={labelColor}
              textAnchor="middle"
            >
              AMG Focus Flow
            </SvgText>
          ) : null}
        </Svg>
      </Animated.View>

      {/* Face-centered precision sweeping clock hand (anchored at 100,100) */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          animated && { transform: [{ rotate: handRotate }] },
        ]}
      >
        <Svg width={size} height={size} viewBox="-8 -8 216 216">
          <Path
            d="M 100 100 L 100 66"
            stroke={accent}
            strokeWidth="4.6"
            strokeLinecap="round"
          />
          <Circle cx="100" cy="100" r="5.5" fill={accent} />
          <Circle cx="100" cy="100" r="2.2" fill="#FFFFFF" opacity="0.65" />
        </Svg>
      </Animated.View>

      {/* Subtle diagonal glass light sheen gliding across the circular face */}
      {animated ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: size / 2, overflow: 'hidden' },
          ]}
        >
          <Animated.View
            style={[
              styles.sheenBand,
              {
                width: size * 0.34,
                height: size * 1.7,
                opacity: sheenOpacity,
                transform: [{ rotate: '28deg' }, { translateX: sheenTranslate }],
              },
            ]}
          />
        </View>
      ) : null}
    </Animated.View>
  );
}

const AppLogoIcon = React.memo(AppLogoIconBase);
export default AppLogoIcon;

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  sheenBand: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
});
