import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const PARTICLES = [
  { dx: -110, dy: -85, rot: '-25deg', icon: 'flag' },
  { dx: 110, dy: -80, rot: '24deg', icon: 'flag' },
  { dx: -72, dy: -120, rot: '-18deg', icon: 'sparkles' },
  { dx: 74, dy: -118, rot: '18deg', icon: 'sparkles' },
  { dx: -135, dy: -35, rot: '-35deg', icon: 'star' },
  { dx: 135, dy: -32, rot: '35deg', icon: 'star' },
  { dx: -38, dy: -138, rot: '-10deg', icon: 'ellipse' },
  { dx: 42, dy: -132, rot: '12deg', icon: 'ellipse' },
];

export default function CelebrationBurst({ celebration, theme }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!celebration?.visible) return;
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: celebration.mode === 'welcome' ? 1600 : 1050,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [celebration?.id, celebration?.visible, celebration?.mode, anim]);

  if (!celebration?.visible) return null;

  const isWelcome = celebration.mode === 'welcome';
  const badgeScale = anim.interpolate({
    inputRange: [0, 0.25, 0.78, 1],
    outputRange: [0.65, 1.05, 1, 0.9],
  });
  const badgeOpacity = anim.interpolate({
    inputRange: [0, 0.16, 0.78, 1],
    outputRange: [0, 1, 1, 0],
  });

  const palette = [theme.accent, '#10B981', theme.accentLight, '#F59E0B'];

  return (
    <View style={styles.root} pointerEvents="none">
      <View style={styles.anchor}>
        {PARTICLES.map((p, idx) => {
          const factor = isWelcome ? 1 : 0.65;
          const tx = anim.interpolate({
            inputRange: [0, 0.7, 1],
            outputRange: [0, p.dx * factor, p.dx * factor * 1.15],
          });
          const ty = anim.interpolate({
            inputRange: [0, 0.6, 1],
            outputRange: [0, p.dy * factor, p.dy * factor + 28],
          });
          const op = anim.interpolate({
            inputRange: [0, 0.15, 0.7, 1],
            outputRange: [0, 1, 0.9, 0],
          });
          return (
            <Animated.View
              key={idx}
              style={[
                styles.particle,
                {
                  opacity: op,
                  transform: [{ translateX: tx }, { translateY: ty }, { rotate: p.rot }],
                },
              ]}
            >
              <Ionicons
                name={p.icon}
                size={isWelcome ? 20 : 14}
                color={palette[idx % palette.length]}
              />
            </Animated.View>
          );
        })}

        <Animated.View
          style={[
            styles.badge,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accent,
              opacity: badgeOpacity,
              transform: [{ scale: badgeScale }],
            },
          ]}
        >
          <Ionicons
            name={isWelcome ? 'flag' : 'sparkles'}
            size={isWelcome ? 20 : 16}
            color={theme.accent}
          />
          <View>
            <Text style={[styles.title, { color: theme.text }]}>
              {celebration.title || (isWelcome ? 'Welcome!' : 'Done!')}
            </Text>
            {celebration.subtitle ? (
              <Text style={[styles.sub, { color: theme.textMuted }]}>
                {celebration.subtitle}
              </Text>
            ) : null}
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anchor: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {
    position: 'absolute',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  sub: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
