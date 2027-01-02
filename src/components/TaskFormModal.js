import React, { useEffect, useState } from 'react';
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
import NeuButton from './NeuButton';
import NeuRecessed from './NeuRecessed';
import NeuToggle from './NeuToggle';
import SmartStarterStrip, {
  SMART_INPUT_CHIPS,
  buildSmartFallbackTitle,
} from './SmartStarterStrip';
import TimePickerAMPM from './TimePickerAMPM';
import {
  formatDateYYYYMMDD,
  formatTime12h,
  isValidDateYYYYMMDD,
} from '../services/taskWindowEngine';
import { PRIORITY_MATRIX_TAGS, hexToRgba } from '../theme/tokens';

const PRE_ALERT_OPTIONS = [
  { mins: 5, label: '5 min' },
  { mins: 15, label: '15 min' },
  { mins: 30, label: '30 min' },
  { mins: 60, label: '1 hr' },
];

const DURATION_PRESETS = [
  { days: 1, label: '1 Day' },
  { days: 2, label: '2 Days' },
  { days: 7, label: '1 Week' },
  { days: 21, label: '3 Weeks' },
];

function addDaysToYYYYMMDD(dateStr, days) {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + Math.max(0, days - 1));
  return formatDateYYYYMMDD(dt);
}

export default function TaskFormModal({
  visible,
  onClose,
  onSave,
  onDelete,
  editingTask = null,
  isNewFromDraft = false,
  initialDate = null,
  tracks = [],
  defaultLeadMinutes = 15,
  theme,
}) {
  const goalTracks = tracks.filter((t) => t.goal_type === 'GOAL');
  const selectableTracks = goalTracks.length > 0 ? goalTracks : tracks;
  const isEditingExisting = Boolean(editingTask?.id) && !isNewFromDraft;

  const [title, setTitle] = useState('');
  const [trackId, setTrackId] = useState(selectableTracks[0]?.id || 1);
  const [taskType, setTaskType] = useState('NORMAL'); // 'NORMAL' | 'ROUTINE'
  const [scheduledDate, setScheduledDate] = useState(initialDate || formatDateYYYYMMDD(new Date()));
  const [durationDays, setDurationDays] = useState(1);
  const [fromTime, setFromTime] = useState('09:00');
  const [toTime, setToTime] = useState('10:00');
  const [preAlertMinutes, setPreAlertMinutes] = useState(15);
  const [routineGroup, setRoutineGroup] = useState('');
  const [priority, setPriority] = useState(1);
  const [pinToWidget, setPinToWidget] = useState(false);
  const [isMit, setIsMit] = useState(false);
  const [cognitiveLoad, setCognitiveLoad] = useState('DEEP'); // 'DEEP' | 'LIGHT'

  useEffect(() => {
    if (!visible) return;
    if (isEditingExisting) {
      setTitle(editingTask.title || '');
      setTrackId(Number(editingTask.track_id) || selectableTracks[0]?.id || 1);
      setTaskType(editingTask.task_type === 'ROUTINE' ? 'ROUTINE' : 'NORMAL');
      setScheduledDate(editingTask.scheduled_date || formatDateYYYYMMDD(new Date()));
      setDurationDays(1);
      setFromTime(editingTask.from_time || editingTask.visible_from_time || '09:00');
      setToTime(editingTask.to_time || editingTask.due_time || '10:00');
      setPreAlertMinutes(Number(editingTask.pre_alert_minutes || 15));
      setRoutineGroup(editingTask.routine_group || '');
      setPriority(Number(editingTask.priority) === 2 ? 2 : 1);
      setPinToWidget(Number(editingTask.pin_to_widget) === 1);
      setIsMit(Number(editingTask.is_mit) === 1);
      setCognitiveLoad(editingTask.cognitive_load === 'LIGHT' ? 'LIGHT' : 'DEEP');
    } else {
      const defPre = [5, 15, 30, 60].includes(Number(defaultLeadMinutes))
        ? Number(defaultLeadMinutes)
        : 15;
      setTitle(editingTask?.title || '');
      setTrackId(selectableTracks[0]?.id || 1);
      setTaskType('NORMAL');
      setScheduledDate(initialDate || formatDateYYYYMMDD(new Date()));
      setDurationDays(1);
      setFromTime('09:00');
      setToTime('10:00');
      setPreAlertMinutes(defPre);
      setRoutineGroup('');
      setPriority(1);
      setPinToWidget(false);
      setIsMit(false);
      setCognitiveLoad('DEEP');
    }
  }, [visible, editingTask, isEditingExisting, initialDate, defaultLeadMinutes]);

  const handleSave = () => {
    const resolvedTitle = title.trim() || buildSmartFallbackTitle(taskType === 'ROUTINE' ? 'todo' : 'task');
    if (taskType === 'NORMAL' && !isValidDateYYYYMMDD(scheduledDate)) {
      Alert.alert('Invalid date', 'Use YYYY-MM-DD format.');
      return;
    }
    if (fromTime >= toTime) {
      Alert.alert(
        'Invalid Time Range',
        '"From Time" must be earlier than "End Time" (e.g., 6:00 AM to 7:00 AM).'
      );
      return;
    }

    const endDate =
      taskType === 'ROUTINE'
        ? ''
        : addDaysToYYYYMMDD(scheduledDate.trim(), durationDays);

    onSave(
      {
        title: resolvedTitle,
        track_id: Number(trackId) || selectableTracks[0]?.id || 1,
        scheduled_date: scheduledDate.trim(),
        end_date: endDate,
        from_time: fromTime,
        to_time: toTime,
        visible_from_time: fromTime,
        due_time: toTime,
        pre_alert_minutes: preAlertMinutes,
        task_type: taskType,
        routine_group: taskType === 'ROUTINE' ? routineGroup.trim() || title.trim() : '',
        priority,
        pin_to_widget: pinToWidget ? 1 : 0,
        is_mit: isMit ? 1 : 0,
        cognitive_load: cognitiveLoad,
      },
      isEditingExisting ? editingTask.id : null
    );
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.text }]}>
              {isEditingExisting ? 'Edit Task' : 'New Task / Routine'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {/* Normal vs Routine Switch */}
            <NeuRecessed theme={theme} radius={999} padding={3} style={{ flexDirection: 'row', marginBottom: 8 }}>
              {[
                { key: 'NORMAL', label: 'Normal Task' },
                { key: 'ROUTINE', label: 'Daily Routine' },
              ].map((t) => {
                const active = taskType === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => setTaskType(t.key)}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 999,
                      alignItems: 'center',
                      backgroundColor: active ? theme.accent : 'transparent',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : theme.textMuted }}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </NeuRecessed>

            <Text style={[styles.label, { color: theme.textMuted }]}>Title</Text>
            <NeuRecessed theme={theme} radius={14} padding={4}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={taskType === 'ROUTINE' ? 'e.g., Morning Yoga' : 'What needs to be completed?'}
                placeholderTextColor={theme.textSoft}
                style={[styles.input, { color: theme.text }]}
              />
            </NeuRecessed>
            {!title.trim() ? (
              <SmartStarterStrip
                items={SMART_INPUT_CHIPS.task}
                onSelect={(val) => setTitle(val)}
                theme={theme}
                heading="Or tap a quick template (auto-fills if left blank):"
              />
            ) : null}

            {selectableTracks.length > 0 ? (
              <>
                <Text style={[styles.label, { color: theme.textMuted }]}>Track</Text>
                <View style={styles.chipWrap}>
                  {selectableTracks.map((tr) => {
                    const selected = Number(tr.id) === Number(trackId);
                    return (
                      <TouchableOpacity
                        key={tr.id}
                        onPress={() => setTrackId(tr.id)}
                        style={[
                          styles.trackChip,
                          {
                            backgroundColor: selected ? hexToRgba(tr.color_hex, 0.22) : theme.trackBg,
                            borderColor: selected ? tr.color_hex : 'transparent',
                          },
                        ]}
                      >
                        <View style={[styles.dot, { backgroundColor: tr.color_hex }]} />
                        <Text style={[styles.chipText, { color: selected ? theme.text : theme.textMuted }]}>
                          {tr.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            {taskType === 'NORMAL' ? (
              <>
                <Text style={[styles.label, { color: theme.textMuted }]}>Start Date (YYYY-MM-DD)</Text>
                <NeuRecessed theme={theme} radius={14} padding={4}>
                  <TextInput
                    value={scheduledDate}
                    onChangeText={setScheduledDate}
                    placeholder="2026-12-25"
                    placeholderTextColor={theme.textSoft}
                    style={[styles.input, { color: theme.text }]}
                  />
                </NeuRecessed>

                <Text style={[styles.label, { color: theme.textMuted }]}>Duration (Auto-ends after)</Text>
                <View style={styles.leadRow}>
                  {DURATION_PRESETS.map((p) => {
                    const sel = durationDays === p.days;
                    return (
                      <TouchableOpacity
                        key={p.days}
                        onPress={() => setDurationDays(p.days)}
                        style={[styles.leadChip, { backgroundColor: sel ? theme.accent : theme.trackBg }]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                          {p.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : (
              <Text style={[styles.helperText, { color: theme.accent }]}>
                Repeats every day continuously until you stop this routine.
              </Text>
            )}

            {/* Explicit From Time -> End Time */}
            <Text style={[styles.label, { color: theme.textMuted }]}>
              From Time ({formatTime12h(fromTime)})
            </Text>
            <TimePickerAMPM value={fromTime} onChange={setFromTime} theme={theme} />

            <Text style={[styles.label, { color: theme.textMuted }]}>
              End Time ({formatTime12h(toTime)})
            </Text>
            <TimePickerAMPM value={toTime} onChange={setToTime} theme={theme} />

            {/* Pre-Alert Alarm/Vibration */}
            <Text style={[styles.label, { color: theme.textMuted }]}>Pre-Alert Before Start</Text>
            <View style={styles.leadRow}>
              {PRE_ALERT_OPTIONS.map((p) => {
                const sel = preAlertMinutes === p.mins;
                return (
                  <TouchableOpacity
                    key={p.mins}
                    onPress={() => setPreAlertMinutes(p.mins)}
                    style={[styles.leadChip, { backgroundColor: sel ? theme.accent : theme.trackBg }]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.helperText, { color: theme.textSoft }]}>
              Pre-alert {preAlertMinutes}m before {formatTime12h(fromTime)} · Auto completion check 15m after {formatTime12h(toTime)} (auto-logs ABSENT if uncompleted).
            </Text>

            <Text style={[styles.label, { color: theme.textMuted }]}>Priority Matrix Tag</Text>
            <View style={[styles.leadRow, { marginBottom: 10 }]}>
              {PRIORITY_MATRIX_TAGS.map((tag) => {
                const isActive =
                  (tag.key === 'urgent' && priority === 2) ||
                  (tag.key === 'deep_work' && priority !== 2 && cognitiveLoad === 'DEEP') ||
                  (tag.key === 'quick_5m' && priority !== 2 && cognitiveLoad === 'LIGHT');
                return (
                  <TouchableOpacity
                    key={tag.key}
                    onPress={() => {
                      if (tag.key === 'urgent') {
                        setPriority(2);
                      } else if (tag.key === 'deep_work') {
                        setPriority(1);
                        setCognitiveLoad('DEEP');
                      } else {
                        setPriority(1);
                        setCognitiveLoad('LIGHT');
                      }
                    }}
                    style={[
                      styles.leadChip,
                      {
                        backgroundColor: isActive ? tag.color : theme.trackBg,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      },
                    ]}
                  >
                    <Ionicons
                      name={tag.icon}
                      size={12}
                      color={isActive ? '#FFFFFF' : tag.color}
                    />
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: isActive ? '#FFFFFF' : theme.text,
                      }}
                    >
                      {tag.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: theme.textMuted }]}>Cognitive Energy Level</Text>
            <View style={styles.leadRow}>
              {[
                { key: 'DEEP', label: '⚡ Deep Thinking' },
                { key: 'LIGHT', label: '🍃 Light / Admin' },
              ].map((cl) => {
                const sel = cognitiveLoad === cl.key;
                return (
                  <TouchableOpacity
                    key={cl.key}
                    onPress={() => setCognitiveLoad(cl.key)}
                    style={[
                      styles.leadChip,
                      { backgroundColor: sel ? theme.accent : theme.trackBg },
                    ]}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {cl.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.optionRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.optionTitle, { color: theme.text }]}>⭐ Top-3 MIT (Most Important)</Text>
                <Text style={[styles.optionSub, { color: theme.textMuted }]}>Pin as one of today’s 3 high-impact wins</Text>
              </View>
              <NeuToggle value={isMit} onValueChange={setIsMit} theme={theme} />
            </View>

            <View style={styles.optionRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.optionTitle, { color: theme.text }]}>High Priority</Text>
                <Text style={[styles.optionSub, { color: theme.textMuted }]}>Float to top of active window</Text>
              </View>
              <NeuToggle value={priority === 2} onValueChange={(v) => setPriority(v ? 2 : 1)} theme={theme} />
            </View>

            <View style={styles.optionRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.optionTitle, { color: theme.text }]}>Pin to Widget</Text>
                <Text style={[styles.optionSub, { color: theme.textMuted }]}>Prioritize on home-screen widget</Text>
              </View>
              <NeuToggle value={pinToWidget} onValueChange={setPinToWidget} theme={theme} />
            </View>

            <View style={styles.footerBtns}>
              {isEditingExisting && onDelete ? (
                <NeuButton
                  theme={theme}
                  onPress={() =>
                    Alert.alert('Delete Task', 'Remove this task permanently?', [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: () => {
                          onDelete(editingTask.id);
                          onClose();
                        },
                      },
                    ])
                  }
                  style={{ flex: 0.45 }}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.danger} />
                  <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 13 }}>Delete</Text>
                </NeuButton>
              ) : null}
              <NeuButton
                label={isEditingExisting ? 'Save Changes' : taskType === 'ROUTINE' ? 'Create Routine' : 'Add Task'}
                variant="coral"
                theme={theme}
                onPress={handleSave}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, borderTopWidth: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontSize: 20, fontWeight: '800' },
  closeBtn: { padding: 6 },
  scroll: { paddingBottom: 24 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, fontWeight: '600' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trackChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1.5, gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 12, fontWeight: '700' },
  leadRow: { flexDirection: 'row', gap: 6 },
  leadChip: { flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center' },
  helperText: { fontSize: 11, marginTop: 8, fontWeight: '600', lineHeight: 16 },
  optionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 12 },
  optionTitle: { fontSize: 14, fontWeight: '700' },
  optionSub: { fontSize: 11, marginTop: 2 },
  footerBtns: { flexDirection: 'row', gap: 10, marginTop: 20 },
});
