/**
 * Editable Confirmation Sheet shown after LiteRT-LM scans a timetable/exam photo or PDF.
 * Nothing is written to SQLite until the user reviews, edits, and taps "Save to Schedule".
 */
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import NeuButton from '../../components/NeuButton';
import {
  commitConfirmedAiPlan,
  generateDeterministicT7Blocks,
} from './plannerPrompts';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function AiPlanConfirmSheet({
  visible,
  initialPlan,
  settings,
  theme,
  onClose,
  onRetake,
  onSaved,
}) {
  const [schedule, setSchedule] = useState(initialPlan?.recurring_schedule || []);
  const [deadlines, setDeadlines] = useState(initialPlan?.deadlines || []);
  const [blocks, setBlocks] = useState(initialPlan?.study_plan_blocks || []);
  const [saving, setSaving] = useState(false);

  const [prevPlan, setPrevPlan] = useState(initialPlan);
  if (initialPlan !== prevPlan) {
    setPrevPlan(initialPlan);
    setSchedule(initialPlan?.recurring_schedule || []);
    setDeadlines(initialPlan?.deadlines || []);
    setBlocks(initialPlan?.study_plan_blocks || []);
  }

  const isUnclear =
    Boolean(initialPlan?.isUnclear) ||
    (schedule.length === 0 && deadlines.length === 0 && blocks.length === 0);

  const handleBuildT7 = () => {
    if (deadlines.length === 0) {
      Alert.alert('Add a Deadline First', 'Add at least one exam or project deadline to build a T-7 plan.');
      return;
    }
    const generated = generateDeterministicT7Blocks(deadlines);
    setBlocks(generated);
  };

  const handleSave = async () => {
    if (schedule.length === 0 && deadlines.length === 0 && blocks.length === 0) {
      Alert.alert('Nothing to Save', 'Add at least one item or retake the scan.');
      return;
    }
    setSaving(true);
    try {
      const counts = await commitConfirmedAiPlan(
        { recurring_schedule: schedule, deadlines, study_plan_blocks: blocks },
        settings
      );
      Alert.alert(
        'Saved to Offline Schedule',
        `Added ${counts.savedSchedule} schedule item(s), ${counts.savedDeadlines} deadline(s), and ${counts.savedBlocks} T-7 prep block(s). Alerts & widgets updated.`
      );
      onSaved?.(counts);
      onClose?.();
    } catch (err) {
      Alert.alert('Save Error', err?.message || 'Could not save parsed schedule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={Boolean(visible)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop || 'rgba(15,23,42,0.55)' }]}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>Review Parsed Plan</Text>
              <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                {initialPlan?.sourceLabel || 'AI Scan'}
                {initialPlan?.backend ? ` · ${initialPlan.backend}` : ''}
                {initialPlan?.elapsedMs ? ` · ${(initialPlan.elapsedMs / 1000).toFixed(1)}s` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          {isUnclear ? (
            <View style={styles.unclearBanner}>
              <Ionicons name="warning-outline" size={16} color="#B45309" />
              <Text style={styles.unclearText}>
                Photo unclear — retake or edit manually
              </Text>
              {onRetake ? (
                <TouchableOpacity onPress={onRetake} style={styles.retakePill}>
                  <Text style={styles.retakeTxt}>Retake</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {/* Section 1: Recurring Schedule */}
            <View style={styles.secHeader}>
              <Text style={[styles.secTitle, { color: theme.text }]}>
                Recurring Schedule ({schedule.length})
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setSchedule((prev) => [
                    ...prev,
                    {
                      title: '',
                      day_of_week: 1,
                      start_time: '09:00',
                      end_time: '10:00',
                      audience_tag: 'student',
                      priority_tag: 'deep_work',
                    },
                  ])
                }
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>+ Add</Text>
              </TouchableOpacity>
            </View>
            {schedule.map((row, idx) => (
              <View key={`sch-${idx}`} style={[styles.rowCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}>
                <TextInput
                  value={row.title}
                  onChangeText={(v) => setSchedule((p) => p.map((x, i) => (i === idx ? { ...x, title: v } : x)))}
                  placeholder="Class / Meeting title"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text, flex: 1 }]}
                />
                <Text style={[styles.badge, { color: theme.accent }]}>
                  {DAY_NAMES[row.day_of_week] || 'Mon'}
                </Text>
                <TextInput
                  value={row.start_time}
                  onChangeText={(v) => setSchedule((p) => p.map((x, i) => (i === idx ? { ...x, start_time: v } : x)))}
                  placeholder="09:00"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.timeInput, { color: theme.text, backgroundColor: theme.trackBg }]}
                />
                <TouchableOpacity onPress={() => setSchedule((p) => p.filter((_, i) => i !== idx))}>
                  <Ionicons name="trash-outline" size={16} color={theme.danger} />
                </TouchableOpacity>
              </View>
            ))}

            {/* Section 2: Deadlines */}
            <View style={styles.secHeader}>
              <Text style={[styles.secTitle, { color: theme.text }]}>
                Deadlines & Exams ({deadlines.length})
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setDeadlines((prev) => [
                    ...prev,
                    {
                      title: '',
                      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                      due_time: '18:00',
                      category: 'exam',
                      audience_tag: 'student',
                      weight: 2,
                      priority_tag: 'urgent',
                    },
                  ])
                }
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>+ Add</Text>
              </TouchableOpacity>
            </View>
            {deadlines.map((row, idx) => (
              <View key={`dl-${idx}`} style={[styles.rowCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}>
                <TextInput
                  value={row.title}
                  onChangeText={(v) => setDeadlines((p) => p.map((x, i) => (i === idx ? { ...x, title: v } : x)))}
                  placeholder="Exam / Deliverable"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text, flex: 1 }]}
                />
                <TextInput
                  value={row.due_date}
                  onChangeText={(v) => setDeadlines((p) => p.map((x, i) => (i === idx ? { ...x, due_date: v } : x)))}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.dateInput, { color: theme.text, backgroundColor: theme.trackBg }]}
                />
                <TouchableOpacity onPress={() => setDeadlines((p) => p.filter((_, i) => i !== idx))}>
                  <Ionicons name="trash-outline" size={16} color={theme.danger} />
                </TouchableOpacity>
              </View>
            ))}

            {/* Section 3: T-7 Study / Sprint Blocks */}
            <View style={styles.secHeader}>
              <Text style={[styles.secTitle, { color: theme.text }]}>
                T-7 Prep Blocks ({blocks.length})
              </Text>
              <TouchableOpacity onPress={handleBuildT7}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#10B981' }}>
                  Build T-7 Prep Plan
                </Text>
              </TouchableOpacity>
            </View>
            {blocks.map((row, idx) => (
              <View key={`bk-${idx}`} style={[styles.rowCard, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}>
                <TextInput
                  value={row.title}
                  onChangeText={(v) => setBlocks((p) => p.map((x, i) => (i === idx ? { ...x, title: v } : x)))}
                  placeholder="Prep block"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text, flex: 1 }]}
                />
                <TextInput
                  value={row.planned_date}
                  onChangeText={(v) => setBlocks((p) => p.map((x, i) => (i === idx ? { ...x, planned_date: v } : x)))}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.dateInput, { color: theme.text, backgroundColor: theme.trackBg }]}
                />
                <TouchableOpacity onPress={() => setBlocks((p) => p.filter((_, i) => i !== idx))}>
                  <Ionicons name="trash-outline" size={16} color={theme.danger} />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>

          <View style={styles.footer}>
            <NeuButton label="Cancel" size="sm" theme={theme} onPress={onClose} />
            <NeuButton
              label={saving ? 'Saving...' : 'Save to Schedule'}
              variant="coral"
              size="sm"
              theme={theme}
              disabled={saving}
              onPress={handleSave}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    borderTopWidth: 1,
    maxHeight: '85%',
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 16, fontWeight: '800' },
  unclearBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  unclearText: { flex: 1, fontSize: 11.5, fontWeight: '800', color: '#B45309' },
  retakePill: { backgroundColor: '#F59E0B', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  retakeTxt: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 6,
  },
  secTitle: { fontSize: 12.5, fontWeight: '800' },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 6,
  },
  input: { fontSize: 12, fontWeight: '700', paddingVertical: 2 },
  badge: { fontSize: 10, fontWeight: '800' },
  timeInput: { width: 48, borderRadius: 8, fontSize: 10.5, fontWeight: '700', textAlign: 'center', paddingVertical: 4 },
  dateInput: { width: 82, borderRadius: 8, fontSize: 10.5, fontWeight: '700', textAlign: 'center', paddingVertical: 4 },
  footer: { flexDirection: 'row', gap: 8, marginTop: 12 },
});
