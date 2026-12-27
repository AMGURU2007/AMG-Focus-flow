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

const MODES = [
  { key: 'NORMAL', label: 'Normal Week', icon: 'sunny-outline', desc: 'Balanced everyday schedule' },
  { key: 'EXAM', label: 'Exam Week', icon: 'school-outline', desc: 'Auto-split daily study blocks' },
  { key: 'PREP', label: 'Preparation Week', icon: 'rocket-outline', desc: 'Deep focus sprint blocks' },
];

export default function ScheduleModeModal({ visible, onClose, currentMode = 'NORMAL', onApply, theme }) {
  const [mode, setMode] = useState(currentMode);
  const [durationDays, setDurationDays] = useState('7');
  const [subjectsText, setSubjectsText] = useState('');

  useEffect(() => {
    if (!visible) return;
    setMode(currentMode || 'NORMAL');
  }, [visible, currentMode]);

  const handleSave = async () => {
    const days = Math.max(1, Math.min(30, Number(durationDays) || 7));
    const subjects = subjectsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (mode !== 'NORMAL' && subjects.length === 0) {
      Alert.alert('Add Focus Subjects', 'Enter at least 1 subject separated by commas (e.g., Math, OS, Python).');
      return;
    }

    await onApply({ mode, durationDays: days, subjects });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Schedule Mode</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={{ gap: 8, marginBottom: 10 }}>
            {MODES.map((m) => {
              const sel = mode === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  onPress={() => setMode(m.key)}
                  style={[
                    styles.modeRow,
                    {
                      backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                      borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                    },
                  ]}
                >
                  <Ionicons name={m.icon} size={18} color={sel ? theme.accent : theme.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>{m.label}</Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted }}>{m.desc}</Text>
                  </View>
                  <Ionicons
                    name={sel ? 'checkmark-circle' : 'ellipse-outline'}
                    size={19}
                    color={sel ? theme.accent : theme.textSoft}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {mode !== 'NORMAL' ? (
            <>
              <Text style={[styles.label, { color: theme.textMuted }]}>Duration (Days)</Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={durationDays}
                  onChangeText={setDurationDays}
                  keyboardType="number-pad"
                  placeholder="7"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>

              <Text style={[styles.label, { color: theme.textMuted }]}>
                Focus Subjects (comma-separated)
              </Text>
              <NeuRecessed theme={theme} radius={12} padding={3}>
                <TextInput
                  value={subjectsText}
                  onChangeText={setSubjectsText}
                  placeholder="OS, Python ML, Circuits"
                  placeholderTextColor={theme.textSoft}
                  style={[styles.input, { color: theme.text }]}
                />
              </NeuRecessed>
              <Text style={{ fontSize: 10.5, color: theme.textSoft, marginTop: 6 }}>
                Automatically creates daily study time blocks for the selected duration.
              </Text>
            </>
          ) : null}

          <NeuButton
            label={mode === 'NORMAL' ? 'Switch to Normal Week' : 'Generate Schedule Blocks'}
            variant="coral"
            theme={theme}
            onPress={handleSave}
            style={{ marginTop: 16 }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, borderTopWidth: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 19, fontWeight: '800' },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  label: { fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  input: { paddingHorizontal: 10, paddingVertical: 8, fontSize: 13.5, fontWeight: '600' },
});
