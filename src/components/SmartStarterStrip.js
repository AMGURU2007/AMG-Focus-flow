import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Reusable ultra-low-RAM smart starter presets used whenever a task, timeline,
 * sticky note, reminder, or quick-add input is empty — turning blank states into
 * working 1-tap actions.
 */

export const SMART_TASK_STARTERS = [
  {
    id: 'deep_work',
    title: 'Deep Focus Block',
    durationMin: 90,
    cognitive_load: 'DEEP',
    is_mit: 1,
    icon: 'flash-outline',
    task_type: 'NORMAL',
    label: '⚡ Deep Focus (90m)',
  },
  {
    id: 'study_sprint',
    title: 'Syllabus Revision Sprint',
    durationMin: 50,
    cognitive_load: 'DEEP',
    is_mit: 1,
    icon: 'book-outline',
    task_type: 'NORMAL',
    label: '📚 Study Sprint (50m)',
  },
  {
    id: 'morning_yoga',
    title: 'Morning Yoga & Breath',
    durationMin: 30,
    cognitive_load: 'LIGHT',
    is_mit: 0,
    icon: 'leaf-outline',
    task_type: 'ROUTINE',
    label: '🧘 Yoga Routine (30m)',
  },
  {
    id: 'lab_review',
    title: 'Project / Lab Log Review',
    durationMin: 45,
    cognitive_load: 'DEEP',
    is_mit: 0,
    icon: 'hardware-chip-outline',
    task_type: 'NORMAL',
    label: '🔧 Lab Review (45m)',
  },
];

export const SMART_INPUT_CHIPS = {
  task: ['Deep Work Block', 'Revise Notes', 'Lab / Project Check', 'Solve 5 Problems', 'Email & Admin'],
  todo: ['Deep Work Block', 'Revise Notes', 'Read 1 Chapter', 'Organize Desk', 'Check Tomorrow Plan'],
  reminder: ['Drink Water & Stretch', 'Call Mentor', 'Evening Review', 'Take Eye Break', 'Pack Lab Kit'],
  sticky: [
    'Today Top 3:\n[ ] Core focus task\n[ ] Revision sprint\n[ ] Evening reflection',
    'Quick Formula / Idea:\n• \n• Key gap to review:',
    'Calls & Follow-ups:\n[ ] \n[ ] ',
    'Exam Checklist:\n[ ] Past paper\n[ ] Weak topic recall',
  ],
  voice: ['Quick Idea Note', 'Feynman Summary', 'Meeting Key Points'],
};

export function buildSmartFallbackTitle(mode = 'todo', now = new Date()) {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const hr = now.getHours();
  if (mode === 'reminder') return `Quick Check-In (${hh}:${mm})`;
  if (mode === 'sticky') return `Today Focus (${hh}:${mm}):\n[ ] Top priority sprint\n[ ] 1-line recall`;
  if (mode === 'voice') return `Voice Note (${hh}:${mm})`;
  if (hr < 11) return 'Morning Deep Focus Sprint';
  if (hr < 16) return 'Core Study / Work Block';
  if (hr < 20) return 'Evening Revision & Wrap-Up';
  return 'Night Plan & 1-Line Recall';
}

function SmartStarterStripBase({
  items = [],
  onSelect,
  theme,
  heading = 'Quick-Start Templates (1-Tap)',
  horizontal = true,
}) {
  if (!Array.isArray(items) || items.length === 0) return null;

  const renderChip = (item, idx) => {
    const label = typeof item === 'string' ? item : item.label || item.title;
    const iconName = typeof item === 'object' && item.icon ? item.icon : 'sparkles-outline';
    return (
      <TouchableOpacity
        key={typeof item === 'object' && item.id ? item.id : `chip-${idx}`}
        activeOpacity={0.8}
        onPress={() => onSelect?.(item)}
        style={[
          styles.chip,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.accentBorder,
          },
        ]}
      >
        <Ionicons name={iconName} size={13} color={theme.accent} />
        <Text style={[styles.chipText, { color: theme.text }]} numberOfLines={1}>
          {label.replace(/\n/g, ' ')}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.wrap}>
      {heading ? (
        <Text style={[styles.heading, { color: theme.textMuted }]}>{heading}</Text>
      ) : null}
      {horizontal ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.row}>{items.map(renderChip)}</View>
        </ScrollView>
      ) : (
        <View style={styles.wrapGrid}>{items.map(renderChip)}</View>
      )}
    </View>
  );
}

const SmartStarterStrip = React.memo(SmartStarterStripBase);
export default SmartStarterStrip;

const styles = StyleSheet.create({
  wrap: {
    marginTop: 8,
  },
  heading: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 7,
  },
  wrapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 210,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '800',
    flexShrink: 1,
  },
});
