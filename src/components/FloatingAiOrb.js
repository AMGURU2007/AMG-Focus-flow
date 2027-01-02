/**
 * FloatingAiOrb — Compact 52dp floating AI & Voice Companion trigger anchored
 * bottom-right above NeuBottomTabBar on main tabs.
 * Tap: open AssistantScreen · 350ms Long-Press: open AssistantScreen with autoListen=true.
 */
import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function FloatingAiOrb({ visible, theme, onPress, onLongPress }) {
  const insets = useSafeAreaInsets();
  if (!visible) return null;

  const bottomOffset = Math.max(10, insets.bottom) + 74;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: bottomOffset }]}>
      <TouchableOpacity
        activeOpacity={0.85}
        delayLongPress={350}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress?.();
        }}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onLongPress?.();
        }}
        accessibilityRole="button"
        accessibilityLabel="AI Assistant and Voice Companion. Tap to open, hold for instant voice capture."
        style={[
          styles.orb,
          {
            backgroundColor: theme.accent,
            borderColor: theme.surfaceElevated,
            shadowColor: theme.isDark ? '#000000' : theme.accent,
          },
        ]}
      >
        <Ionicons name="sparkles" size={22} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 16,
    zIndex: 35,
  },
  orb: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: Platform.OS === 'android' ? 10 : 0,
  },
});
