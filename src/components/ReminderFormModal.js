import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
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
import TimePickerAMPM from './TimePickerAMPM';
import { formatDateYYYYMMDD, formatTime12h, isValidDateYYYYMMDD } from '../services/taskWindowEngine';

const TYPES = [
  { key: 'REMINDER', label: 'Reminder', icon: 'alarm-outline' },
  { key: 'MEETING', label: 'Meeting', icon: 'people-outline' },
  { key: 'CALL', label: 'Call', icon: 'call-outline' },
];

const PRE_ALERTS = [5, 15, 30];

export default function ReminderFormModal({ visible, onClose, onSave, initialDate, theme }) {
  const [title, setTitle] = useState('');
  const [reminderType, setReminderType] = useState('REMINDER');
  const [dateStr, setDateStr] = useState(initialDate || formatDateYYYYMMDD(new Date()));
  const [timeStr, setTimeStr] = useState('09:00');
  const [preAlertMin, setPreAlertMin] = useState(15);
  const [repeatDaily, setRepeatDaily] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle('');
    setReminderType('REMINDER');
    setDateStr(initialDate || formatDateYYYYMMDD(new Date()));
    setTimeStr('09:00');
    setPreAlertMin(15);
    setRepeatDaily(false);
  }, [visible, initialDate]);

  const handleSubmit = () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Enter what you want to be reminded about.');
      return;
    }
    if (!repeatDaily && !isValidDateYYYYMMDD(dateStr)) {
      Alert.alert('Invalid date', 'Use YYYY-MM-DD format.');
      return;
    }
    onSave({
      title: title.trim(),
      reminder_type: reminderType,
      reminder_date: dateStr.trim(),
      reminder_time: timeStr,
      pre_alert_minutes: preAlertMin,
      repeat_daily: repeatDaily ? 1 : 0,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>New Reminder / Call</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Type Selector: Reminder / Meeting / Call */}
          <View style={styles.rowGap}>
            {TYPES.map((tp) => {
              const sel = reminderType === tp.key;
              return (
                <TouchableOpacity
                  key={tp.key}
                  onPress={() => setReminderType(tp.key)}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Ionicons name={tp.icon} size={14} color={sel ? '#FFFFFF' : theme.textMuted} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                    {tp.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { color: theme.textMuted }]}>Title</Text>
          <NeuRecessed theme={theme} radius={14} padding={4}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={
                reminderType === 'CALL'
                  ? 'e.g., Call mentor about PCB'
                  : reminderType === 'MEETING'
                    ? 'e.g., Team standup'
                    : 'e.g., Submit lab record'
              }
              placeholderTextColor={theme.textSoft}
              style={[styles.input, { color: theme.text }]}
            />
          </NeuRecessed>

          {!repeatDaily ? (
            <>
              <Text style={[styles.label, { color: theme.textMuted }]}>Date (YYYY-MM-DD)</Text>
              <NeuRecessed theme={theme} radius={14} padding={4}>
                <TextInput
                  value={dateStr}
                  onChangeText={setDateStr}
                  placeholder="2026-12-25"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>
            </>
          ) : null}

          <Text style={[styles.label, { color: theme.textMuted }]}>
            Time ({formatTime12h(timeStr)})
          </Text>
          <TimePickerAMPM value={timeStr} onChange={setTimeStr} theme={theme} />

          <Text style={[styles.label, { color: theme.textMuted }]}>Pre-Alert (Sound / Vibration)</Text>
          <View style={styles.rowGap}>
            {PRE_ALERTS.map((mins) => {
              const sel = preAlertMin === mins;
              return (
                <TouchableOpacity
                  key={mins}
                  onPress={() => setPreAlertMin(mins)}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: sel ? theme.accent : theme.trackBg,
                      borderColor: sel ? theme.accent : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                    {mins} min before
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.toggleRow}>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}>
              Repeat Daily
            </Text>
            <NeuToggle value={repeatDaily} onValueChange={setRepeatDaily} theme={theme} />
          </View>

          <NeuButton
            label={`Save ${reminderType === 'CALL' ? 'Call' : reminderType === 'MEETING' ? 'Meeting' : 'Reminder'}`}
            variant="coral"
            theme={theme}
            onPress={handleSubmit}
            style={{ marginTop: 18 }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, borderTopWidth: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 19, fontWeight: '800' },
  rowGap: { flexDirection: 'row', gap: 7, marginTop: 2 },
  typeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 5 },
  input: { paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, fontWeight: '600' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
});
