/**
 * Horizontal chip palette for toggling widget elements on/off the V2 canvas.
 */
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const PALETTE_ELEMENTS = [
  { key: 'showTasks', label: 'Tasks', icon: 'checkbox-outline' },
  { key: 'showVoiceMic', label: 'Voice Mic', icon: 'mic-outline' },
  { key: 'showSmiley', label: 'Smiley', icon: 'happy-outline' },
  { key: 'showWishes', label: 'Motivation / Wishes', icon: 'sparkles-outline' },
  { key: 'showTimer', label: 'Clock / Countdown', icon: 'time-outline' },
  { key: 'showRing', label: 'Progress Ring', icon: 'pie-chart-outline' },
  { key: 'showStickyNote', label: 'Sticky Note', icon: 'document-text-outline' },
];

export default function ElementsPalette({
  accent,
  theme,
  isElementOn,
  onToggle,
  iconOverrides = {},
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.content}
    >
      {PALETTE_ELEMENTS.map((el) => {
        const active = isElementOn(el.key);
        const ov = iconOverrides?.[el.key];
        return (
          <TouchableOpacity
            key={el.key}
            onPress={() => onToggle(el.key)}
            style={[
              styles.pill,
              {
                backgroundColor: active ? accent : theme.surfaceElevated,
                borderColor: active ? accent : theme.accentBorder,
              },
            ]}
          >
            {ov?.type === 'emoji' && ov.value ? (
              <Text style={{ fontSize: 12 }}>{ov.value}</Text>
            ) : (
              <Ionicons
                name={ov?.type === 'ion' && ov.value ? ov.value : el.icon}
                size={13}
                color={active ? '#FFFFFF' : theme.accent}
              />
            )}
            <Text style={[styles.label, { color: active ? '#FFFFFF' : theme.text }]}>
              {el.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { maxHeight: 46, flexGrow: 0, marginTop: 8 },
  content: { paddingHorizontal: 14, gap: 7, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  label: { fontSize: 10.5, fontWeight: '800' },
});
