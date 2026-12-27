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
import NeuCard from './NeuCard';
import NeuRecessed from './NeuRecessed';
import NeuToggle from './NeuToggle';
import TimePickerAMPM from './TimePickerAMPM';
import {
  formatTime12h,
  hhmmToMinutes,
  subtractMinutesFromHHMM,
} from '../services/taskWindowEngine';

const LEAD_OPTIONS = [15, 30, 45, 60];

function computeRemainingLabel(targetTime, nowClock) {
  const nowMin = nowClock.getHours() * 60 + nowClock.getMinutes();
  const targetMin = hhmmToMinutes(targetTime);
  let diff = targetMin - nowMin;
  if (diff < 0) diff += 1440;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (diff === 0) return 'Target time now';
  if (h === 0) return `In ${m}m`;
  return `In ${h}h ${m}m`;
}

export default function SmartReminderTimerCard({
  theme,
  settings,
  nowClock,
  compact = false,
  disabled = false,
  onUpdateSmartReminder,
  onSnooze,
}) {
  const enabled = settings.smart_reminder_enabled === 'true';
  const targetTime = settings.smart_reminder_target_time || '18:00';
  const leadMinutes = Number(settings.smart_reminder_lead_minutes || 30);
  const label = settings.smart_reminder_label || 'Daily Wrap-Up';

  const [pickerVisible, setPickerVisible] = useState(false);
  const [draftTime, setDraftTime] = useState(targetTime);
  const [draftLead, setDraftLead] = useState(leadMinutes);
  const [draftLabel, setDraftLabel] = useState(label);

  useEffect(() => {
    setDraftTime(targetTime);
    setDraftLead(leadMinutes);
    setDraftLabel(label);
  }, [targetTime, leadMinutes, label]);

  const windowStart = subtractMinutesFromHHMM(targetTime, leadMinutes);
  const remainingLabel = computeRemainingLabel(targetTime, nowClock);

  const handleToggle = async () => {
    if (disabled) return;
    const res = await onUpdateSmartReminder({ enabled: !enabled });
    if (!enabled && res && !res.scheduled && res.reason === 'permission_denied') {
      Alert.alert(
        'Notifications Required',
        'Allow notifications for AMG Focus Flow to receive pre-alert reminders.'
      );
    }
  };

  const handleLeadSelect = async (mins) => {
    if (disabled) return;
    await onUpdateSmartReminder({ leadMinutes: mins });
  };

  const handleSaveModal = async () => {
    const res = await onUpdateSmartReminder({
      enabled: true,
      targetTime: draftTime,
      leadMinutes: draftLead,
      label: draftLabel.trim() || 'Daily Wrap-Up',
    });
    setPickerVisible(false);
    if (res && !res.scheduled && res.reason === 'permission_denied') {
      Alert.alert('Saved', 'Target time updated. Enable notifications to receive pre-alerts.');
    }
  };

  const handleSnooze = async () => {
    if (disabled) return;
    await onSnooze(15);
  };

  return (
    <>
      <NeuCard theme={theme} padding={compact ? 12 : theme.cardPadding}>
        <View style={styles.topRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <View style={styles.badgeRow}>
              <Ionicons
                name={enabled ? 'alarm' : 'alarm-outline'}
                size={13}
                color={theme.accent}
              />
              <Text style={[styles.eyebrow, { color: theme.accent }]} numberOfLines={1}>
                SMART REMINDER TIMER · {label.toUpperCase()}
              </Text>
            </View>

            <View style={styles.timeRow}>
              <Text style={[styles.bigTime, compact && { fontSize: 22 }, { color: theme.text }]}>
                {enabled ? formatTime12h(targetTime) : 'No Active Alert'}
              </Text>
              {enabled ? (
                <View style={[styles.remPill, { backgroundColor: theme.accentSoft }]}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent }}>
                    {remainingLabel}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={[styles.subText, { color: theme.textMuted }]}>
              {enabled
                ? `Pre-alerts active: ${formatTime12h(windowStart)} → ${formatTime12h(targetTime)} (${leadMinutes}m before)`
                : 'Tap Change Time to arm a reminder, meeting, or call pre-alert.'}
            </Text>
          </View>

          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <NeuToggle
              value={enabled}
              onValueChange={handleToggle}
              theme={theme}
              width={52}
              height={28}
              showLabels={false}
            />
            <Text style={{ fontSize: 9.5, fontWeight: '700', color: enabled ? theme.accent : theme.textSoft }}>
              {enabled ? 'PRE-ALERT ON' : 'OFF'}
            </Text>
          </View>
        </View>

        {!compact ? (
          <View style={styles.leadRow}>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
              Lead:
            </Text>
            {LEAD_OPTIONS.map((m) => {
              const sel = leadMinutes === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => handleLeadSelect(m)}
                  style={[
                    styles.leadChip,
                    {
                      backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                      borderColor: sel ? theme.accent : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? theme.accent : theme.textMuted }}>
                    {m}m
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <NeuButton
            size="sm"
            theme={theme}
            onPress={() => !disabled && setPickerVisible(true)}
            style={{ flex: 1 }}
          >
            <Ionicons name="time-outline" size={14} color={theme.accent} />
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
              Change Time
            </Text>
          </NeuButton>

          <NeuButton
            size="sm"
            variant="coral"
            theme={theme}
            onPress={handleSnooze}
            style={{ flex: 0.9 }}
          >
            <Ionicons name="add-circle-outline" size={14} color="#FFFFFF" />
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
              Snooze +15m
            </Text>
          </NeuButton>
        </View>
      </NeuCard>

      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={[styles.overlay, { backgroundColor: theme.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.bg, borderColor: theme.accentBorder },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Set Smart Reminder Time
              </Text>
              <TouchableOpacity onPress={() => setPickerVisible(false)}>
                <Ionicons name="close" size={22} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { color: theme.textMuted }]}>Reminder Label</Text>
            <NeuRecessed theme={theme} radius={12} padding={3}>
              <TextInput
                value={draftLabel}
                onChangeText={setDraftLabel}
                placeholder="e.g., Daily Wrap-Up"
                placeholderTextColor={theme.textSoft}
                style={[styles.input, { color: theme.text }]}
              />
            </NeuRecessed>

            <View style={{ marginTop: 12 }}>
              <TimePickerAMPM
                label="Target Deadline / Time"
                value={draftTime}
                onChange={setDraftTime}
                theme={theme}
              />
            </View>

            <Text style={[styles.label, { color: theme.textMuted }]}>
              Pre-Alert Lead Time (before target)
            </Text>
            <View style={styles.leadRowModal}>
              {LEAD_OPTIONS.map((m) => {
                const sel = draftLead === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setDraftLead(m)}
                    style={[
                      styles.leadChipModal,
                      {
                        backgroundColor: sel ? theme.accent : theme.trackBg,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                      {m}m
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 8, textAlign: 'center' }}>
              Starts alerting at {formatTime12h(subtractMinutesFromHHMM(draftTime, draftLead))} until {formatTime12h(draftTime)}
            </Text>

            <View style={styles.modalBtnRow}>
              <NeuButton label="Cancel" size="sm" theme={theme} onPress={() => setPickerVisible(false)} style={{ flex: 1 }} />
              <NeuButton label="Save & Arm" variant="coral" size="sm" theme={theme} onPress={handleSaveModal} style={{ flex: 1.2 }} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7, flexShrink: 1 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  bigTime: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  remPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  subText: { fontSize: 11, fontWeight: '600', marginTop: 3 },
  leadRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  leadChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 370, borderRadius: 24, padding: 18, borderWidth: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  label: { fontSize: 11.5, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  input: { paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, fontWeight: '600' },
  leadRowModal: { flexDirection: 'row', gap: 8 },
  leadChipModal: { flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center' },
  modalBtnRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
});
