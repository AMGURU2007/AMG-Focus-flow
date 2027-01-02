import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export const SMART_TASK_STARTERS = [
  {
    id: 'deep_focus_50',
    label: '50m Deep Focus',
    title: 'Deep Focus Block',
    durationMin: 50,
    task_type: 'NORMAL',
    is_mit: true,
    cognitive_load: 'DEEP',
  },
  {
    id: 'quick_review_25',
    label: '25m Quick Review',
    title: 'Quick Review & Plan',
    durationMin: 25,
    task_type: 'NORMAL',
    is_mit: false,
    cognitive_load: 'LIGHT',
  },
  {
    id: 'daily_routine_30',
    label: '30m Daily Routine',
    title: 'Morning Study / Work Routine',
    durationMin: 30,
    task_type: 'ROUTINE',
    is_mit: false,
    cognitive_load: 'LIGHT',
  },
  {
    id: 'action_items_15',
    label: '15m Action Items',
    title: 'Clear Post-Meeting Action Items',
    durationMin: 15,
    task_type: 'NORMAL',
    is_mit: true,
    cognitive_load: 'LIGHT',
  },
];

export const SMART_INPUT_CHIPS = {
  task: [
    'Deep Focus Sprint (50m)',
    'Review Today’s Top 3 Priorities',
    'Complete Pending Assignment / PR',
    'Quick 5-Min Inbox Cleanup',
  ],
  todo: [
    'Drink 1 Glass of Water',
    'Send Follow-Up Message',
    'Tidy Desk & Prep Next Block',
    'Verify Tomorrow’s Schedule',
  ],
  reminder: [
    'Take a 5-Min Stretch Break',
    'Evening Wrap-Up & Review',
    'Prepare for Next Meeting / Class',
    'Backup Important Notes',
  ],
  sticky: [
    'Top 3 Today:\n1. \n2. \n3. ',
    'Quick Idea:\n• ',
    'Action Items:\n[ ] \n[ ] ',
    'Don’t Forget:\n• ',
  ],
  voice: [
    'Action: Follow up with team tomorrow at 10 AM',
    'Key Note: Finalize milestones before Friday 5 PM',
  ],
};

export function buildSmartFallbackTitle(mode = 'task') {
  const m = String(mode || 'task').toLowerCase();
  if (m === 'todo') return 'Quick To-Do';
  if (m === 'reminder') return 'Focus Check-In';
  if (m === 'sticky') return 'Quick Note';
  if (m === 'voice') return 'Voice Note';
  return 'Focus Task';
}

export default function SmartStarterStrip({
  items = [],
  onSelect,
  theme,
  heading = '',
}) {
  if (!Array.isArray(items) || items.length === 0) return null;

  const chipBg = theme?.trackBg || '#E2E6EE';
  const chipBorder = theme?.accentBorderRecessed || 'rgba(15,23,42,0.08)';
  const textColor = theme?.text || '#1E222B';
  const mutedColor = theme?.textMuted || '#64748B';

  return (
    <View style={styles.wrap}>
      {heading ? (
        <Text style={[styles.heading, { color: mutedColor }]}>{heading}</Text>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {items.map((item, idx) => {
            const label =
              typeof item === 'string'
                ? item.replace(/\n/g, ' ')
                : item?.label || item?.title || 'Starter';
            return (
              <TouchableOpacity
                key={typeof item === 'object' && item?.id ? item.id : `ss-${idx}`}
                activeOpacity={0.8}
                onPress={() => onSelect?.(item)}
                style={[
                  styles.chip,
                  { backgroundColor: chipBg, borderColor: chipBorder },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.chipText, { color: textColor }]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 4,
    marginBottom: 4,
  },
  heading: {
    fontSize: 10.5,
    fontWeight: '700',
    marginBottom: 5,
  },
  row: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 210,
  },
  chipText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
});
