/**
 * 1-tap Student | Working Pro | Hybrid switcher pill row.
 * Shared across HomeScreen, SettingsScreen, and OnboardingSlidesScreen.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  AUDIENCE_MODE_LIST,
  audienceToCockpitMode,
  resolveAudienceMode,
} from './audienceMode';

export default function ModeSwitcher({
  settings,
  value,
  onSelect,
  theme,
  compact = false,
  foregroundOnAccent = '#FFFFFF',
}) {
  const activeMode = resolveAudienceMode(value !== undefined ? value : settings);

  return (
    <View style={[styles.row, compact ? styles.rowCompact : null]}>
      {AUDIENCE_MODE_LIST.map((am) => {
        const sel = activeMode === am.key;
        return (
          <TouchableOpacity
            key={am.key}
            activeOpacity={0.85}
            onPress={() => onSelect?.(am.key, audienceToCockpitMode(am.key))}
            style={[
              compact ? styles.pillCompact : styles.pill,
              {
                backgroundColor: sel ? theme.accent : theme.trackBg,
                borderColor: sel ? theme.accent : theme.accentBorderRecessed,
              },
            ]}
          >
            <Ionicons
              name={am.icon}
              size={compact ? 11 : 13}
              color={sel ? foregroundOnAccent : theme.textMuted}
            />
            <Text
              numberOfLines={1}
              style={[
                compact ? styles.labelCompact : styles.label,
                { color: sel ? foregroundOnAccent : theme.text },
              ]}
            >
              {compact ? am.short : am.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  rowCompact: { gap: 5 },
  pill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pillCompact: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: { fontSize: 10.5, fontWeight: '800' },
  labelCompact: { fontSize: 10, fontWeight: '800' },
});
