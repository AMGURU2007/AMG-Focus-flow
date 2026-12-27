import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const BRAND_LOGO_IMG = require('../../assets/brand_logo.png');

/**
 * Official AMG Focus Flow Company Logo
 * Displays the real sculpted pearl-white neumorphic AMG Focus Flow icon (`assets/brand_logo.png`)
 * framed cleanly with an optional subtle theme-synced halo ring so it is ALWAYS recognizable,
 * crisp, and never clipped on any screen size (Light, Dark, or AMOLED).
 */
function AppLogoIconBase({
  size = 42,
  theme,
  animated = false,
  pressed = false,
  forceOriginalColors = false,
  showRing = true,
}) {
  const isDark = Boolean(theme?.isDark);
  const isDefaultCoral =
    forceOriginalColors || !theme?.colorThemeKey || theme.colorThemeKey === 'coral';
  const accent = isDefaultCoral ? '#FF5A36' : theme?.accent || '#FF5A36';
  const outerRingSize = showRing ? size + 6 : size;

  const pressScale = useRef(new Animated.Value(1)).current;
  const breath = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(pressScale, {
      toValue: pressed ? 0.94 : 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [pressed, pressScale]);

  useEffect(() => {
    if (!animated) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 2100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 2100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animated, breath]);

  const pulseScale = breath.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.035],
  });

  const gradId = `amg-ring-${Math.round(size)}-${isDark ? 'd' : 'l'}`;

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          width: outerRingSize,
          height: outerRingSize,
          borderRadius: outerRingSize / 2,
          transform: [{ scale: animated ? Animated.multiply(pressScale, pulseScale) : pressScale }],
        },
      ]}
    >
      {showRing ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={outerRingSize} height={outerRingSize} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor={accent} />
                <Stop offset="100%" stopColor="#10B981" />
              </LinearGradient>
            </Defs>
            <Circle
              cx="50"
              cy="50"
              r="47"
              fill={isDark ? '#1E2128' : '#FFFFFF'}
              stroke={`url(#${gradId})`}
              strokeWidth="4"
            />
          </Svg>
        </View>
      ) : null}

      <View
        style={[
          styles.innerCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: '#EEF0F4',
          },
        ]}
      >
        <Image
          source={BRAND_LOGO_IMG}
          resizeMode="cover"
          fadeDuration={0}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
          }}
        />
      </View>
    </Animated.View>
  );
}

const AppLogoIcon = React.memo(AppLogoIconBase);
export default AppLogoIcon;

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  innerCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
