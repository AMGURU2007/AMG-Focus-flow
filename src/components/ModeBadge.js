/**
 * ModeBadge — Compact unified Audience Mode pill (Student | Working Pro | Hybrid).
 * Uses resolveAudienceMode() & getAudienceModeLabels() as the single source of truth.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  AUDIENCE_MODE_LIST,
  getAudienceModeLabels,
  resolveAudienceMode,
} from '../features/audienceMode/audienceMode';

export default function ModeBadge({
  settings,
  theme,
  onPress,
  showScheduleHint = false,
  compact = false,
  style,
}) {
  const modeKey = resolveAudienceMode(settings);
  const meta = AUDIENCE_MODE_LIST.find((m) => m.key === modeKey) || AUDIENCE_MODE_LIST[2];
  const labels = getAudienceModeLabels(modeKey);

  const content = (
    <View
      style={[
        styles.pill,
        compact && styles.pillCompact,
        {
          backgroundColor: theme.accentSoft,
          borderColor: theme.accentBorder,
        },
        style,
      ]}
    >
      <Ionicons name={meta.icon} size={compact ? 11 : 12} color={theme.accent} />
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          compact && { fontSize: 10 },
          { color: theme.accent },
        ]}
      >
        {showScheduleHint ? labels.scheduleTitle : meta.short}
      </Text>
      {onPress ? <Ionicons name="chevron-down" size={10} color={theme.accent} /> : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Current mode: ${meta.label}. Tap to switch mode.`}
    >
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillCompact: {
    paddingHorizontal: 7,
    paddingVertical: 3.5,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '800',
  },
});
