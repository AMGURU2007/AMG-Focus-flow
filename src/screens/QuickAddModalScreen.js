import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import NeuButton from '../components/NeuButton';
import SmartStarterStrip, {
  SMART_INPUT_CHIPS,
  buildSmartFallbackTitle,
} from '../components/SmartStarterStrip';
import { useApp } from '../context/AppContext';
import {
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
  getPaperColorMeta,
} from '../widget/stickyPaperPresets';
import {
  addMinutesToHHMM,
  formatTimeHHMM,
  subtractMinutesFromHHMM,
} from '../services/taskWindowEngine';

const REMINDER_TYPES = [
  { id: 'REMINDER', label: 'Reminder', icon: 'alarm-outline' },
  { id: 'MEETING', label: 'Meeting', icon: 'people-outline' },
  { id: 'CALL', label: 'Call', icon: 'call-outline' },
];

/**
 * Lightweight Instant Quick-Add Overlay opened directly by Home-Screen Widget deep links:
 *   - amgfocusflow://quick/todo
 *   - amgfocusflow://quick/reminder
 *   - amgfocusflow://quick/sticky
 * Saves straight to SQLite and refreshes home-screen widgets immediately.
 */
export default function QuickAddModalScreen() {
  const {
    theme,
    quickAddMode,
    closeQuickAdd,
    tracks,
    todayStr,
    saveTask,
    saveTrack,
    addReminderItem,
    addStickyNoteItem,
  } = useApp();

  const [mode, setMode] = useState('todo');
  const [title, setTitle] = useState('');
  const [selectedTrackId, setSelectedTrackId] = useState(null);
  const [dueTime, setDueTime] = useState(() => addMinutesToHHMM(formatTimeHHMM(new Date()), 60));
  const [reminderType, setReminderType] = useState('REMINDER');
  const [preAlertMin, setPreAlertMin] = useState(15);
  const [stickyColor, setStickyColor] = useState(STICKY_PAPER_COLORS[0].hex);
  const [paperStyle, setPaperStyle] = useState('curled');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!quickAddMode) return;
    setMode(quickAddMode);
    setTitle('');
    setSavedMsg('');
    setSelectedTrackId(tracks[0]?.id || null);
    setDueTime(addMinutesToHHMM(formatTimeHHMM(new Date()), 60));
  }, [quickAddMode, tracks]);

  if (!quickAddMode) return null;

  const handleSave = async () => {
    const clean = title.trim() || buildSmartFallbackTitle(mode);

    if (mode === 'todo') {
      let trackId = selectedTrackId || tracks[0]?.id || null;
      if (!trackId) {
        trackId = await saveTrack({
          name: 'General',
          color_hex: theme.accent || '#FF5A36',
          icon_name: 'rocket-outline',
          goal_type: 'GOAL',
          target_minutes: 600,
          period: 'WEEKLY',
        });
      }
      const fromTime = subtractMinutesFromHHMM(dueTime, 60);
      await saveTask({
        track_id: trackId,
        title: clean,
        scheduled_date: todayStr,
        from_time: fromTime,
        to_time: dueTime,
        visible_from_time: subtractMinutesFromHHMM(fromTime, 30),
        due_time: dueTime,
        pre_alert_minutes: 15,
        task_type: 'NORMAL',
        priority: 1,
        pin_to_widget: 1,
      });
      setSavedMsg('Task added & widget updated!');
    } else if (mode === 'reminder') {
      await addReminderItem({
        title: clean,
        reminder_date: todayStr,
        reminder_time: dueTime,
        reminder_type: reminderType,
        pre_alert_minutes: preAlertMin,
        repeat_daily: 0,
      });
      setSavedMsg('Reminder scheduled & widget synced!');
    } else {
      await addStickyNoteItem({
        content: clean,
        color: stickyColor,
        paper_style: paperStyle,
        font_size: 'medium',
        font_style: 'handwritten',
      });
      setSavedMsg('Sticky note saved & synced!');
    }

    setTitle('');
    setTimeout(() => {
      setSavedMsg('');
    }, 2200);
  };

  const colorMeta = getPaperColorMeta(stickyColor);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={closeQuickAdd}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>Quick Add</Text>
            <TouchableOpacity
              onPress={closeQuickAdd}
              style={[styles.closeBtn, { backgroundColor: theme.trackBg }]}
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>

          {/* 3 Mode Tabs */}
          <View style={[styles.modeRow, { backgroundColor: theme.trackBg }]}>
            {[
              { id: 'todo', label: '+ To-Do' },
              { id: 'reminder', label: '+ Reminder' },
              { id: 'sticky', label: '+ Sticky' },
            ].map((tab) => {
              const sel = mode === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => {
                    setMode(tab.id);
                    setSavedMsg('');
                  }}
                  style={[
                    styles.modeTab,
                    { backgroundColor: sel ? theme.accent : 'transparent' },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {savedMsg ? (
            <View style={styles.confirmBanner}>
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#10B981' }}>{savedMsg}</Text>
            </View>
          ) : null}

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 310 }}>
            <TextInput
              autoFocus
              multiline={mode === 'sticky'}
              value={title}
              onChangeText={setTitle}
              placeholder={
                mode === 'todo'
                  ? 'What do you want to finish today?'
                  : mode === 'reminder'
                    ? 'Reminder / meeting / call title...'
                    : 'Write your quick sticky note...'
              }
              placeholderTextColor={mode === 'sticky' ? 'rgba(30,41,59,0.45)' : theme.textSoft}
              style={[
                styles.input,
                mode === 'sticky'
                  ? {
                      backgroundColor: stickyColor,
                      color: colorMeta.ink,
                      minHeight: 88,
                      textAlignVertical: 'top',
                      borderColor: 'rgba(15,23,42,0.12)',
                      fontFamily: 'serif',
                      fontWeight: '700',
                    }
                  : {
                      backgroundColor: theme.trackBg,
                      color: theme.text,
                      borderColor: theme.accentBorderRecessed,
                    },
              ]}
            />

            {!title.trim() ? (
              <View style={{ marginBottom: 10 }}>
                <SmartStarterStrip
                  items={SMART_INPUT_CHIPS[mode] || SMART_INPUT_CHIPS.todo}
                  onSelect={(val) => setTitle(val)}
                  theme={theme}
                  heading="Quick-fill templates (1-tap):"
                />
              </View>
            ) : null}

            {mode === 'todo' && tracks.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {tracks.map((tr) => {
                    const sel = Number(selectedTrackId) === Number(tr.id);
                    return (
                      <TouchableOpacity
                        key={tr.id}
                        onPress={() => setSelectedTrackId(tr.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: sel ? theme.accent : theme.trackBg,
                            borderColor: sel ? theme.accent : 'transparent',
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                          {tr.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            ) : null}

            {(mode === 'todo' || mode === 'reminder') ? (
              <View style={{ marginBottom: 10 }}>
                <Text style={[styles.label, { color: theme.textMuted }]}>Time (HH:mm)</Text>
                <TextInput
                  value={dueTime}
                  onChangeText={setDueTime}
                  placeholder="18:00"
                  placeholderTextColor={theme.textSoft}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.trackBg,
                      color: theme.text,
                      borderColor: theme.accentBorderRecessed,
                      marginBottom: 8,
                    },
                  ]}
                />
              </View>
            ) : null}

            {mode === 'reminder' ? (
              <View style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                  {REMINDER_TYPES.map((rt) => {
                    const sel = reminderType === rt.id;
                    return (
                      <TouchableOpacity
                        key={rt.id}
                        onPress={() => setReminderType(rt.id)}
                        style={[
                          styles.chip,
                          {
                            flex: 1,
                            justifyContent: 'center',
                            backgroundColor: sel ? theme.accent : theme.trackBg,
                            borderColor: sel ? theme.accent : 'transparent',
                          },
                        ]}
                      >
                        <Ionicons name={rt.icon} size={13} color={sel ? '#FFFFFF' : theme.textMuted} />
                        <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                          {rt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[5, 15, 30].map((m) => {
                    const sel = preAlertMin === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setPreAlertMin(m)}
                        style={[
                          styles.chip,
                          {
                            flex: 1,
                            justifyContent: 'center',
                            backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                            borderColor: sel ? theme.accent : 'transparent',
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? theme.accent : theme.textMuted }}>
                          {m}m before
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {mode === 'sticky' ? (
              <View style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                  {STICKY_PAPER_COLORS.map((c) => (
                    <TouchableOpacity
                      key={c.key}
                      onPress={() => setStickyColor(c.hex)}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: c.hex,
                        borderWidth: stickyColor === c.hex ? 2.5 : 1,
                        borderColor: stickyColor === c.hex ? theme.accent : 'rgba(15,23,42,0.18)',
                      }}
                    />
                  ))}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {STICKY_PAPER_STYLES.map((ps) => {
                      const sel = paperStyle === ps.id;
                      return (
                        <TouchableOpacity
                          key={ps.id}
                          onPress={() => setPaperStyle(ps.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: sel ? theme.accent : theme.trackBg,
                              borderColor: sel ? theme.accent : 'transparent',
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                            {ps.short}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            ) : null}
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <NeuButton label="Save Now" variant="coral" theme={theme} onPress={handleSave} style={{ flex: 1 }} />
            <NeuButton label="Done" theme={theme} onPress={closeQuickAdd} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    padding: 18,
  },
  sheet: {
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: { fontSize: 19, fontWeight: '800' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
  },
  input: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
    borderWidth: 1,
    marginBottom: 10,
  },
  label: { fontSize: 10.5, fontWeight: '800', marginBottom: 4, textTransform: 'uppercase' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
});
