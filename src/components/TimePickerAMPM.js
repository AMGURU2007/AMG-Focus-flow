import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pad2 } from '../services/taskWindowEngine';

function parse24To12(hhmm = '12:00') {
  const parts = String(hhmm || '12:00').split(':').map(Number);
  const h24 = Number.isFinite(parts[0]) ? Math.max(0, Math.min(23, parts[0])) : 12;
  const min = Number.isFinite(parts[1]) ? Math.max(0, Math.min(59, parts[1])) : 0;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { h12, min, period };
}

function format12To24(h12, min, period) {
  let h24 = h12 % 12;
  if (period === 'PM') h24 += 12;
  return `${pad2(h24)}:${pad2(min)}`;
}

export default function TimePickerAMPM({ label, value = '12:00', onChange, theme }) {
  const { h12, min, period } = parse24To12(value);

  const changeHour = (delta) => {
    const nextH = ((h12 - 1 + delta + 12) % 12) + 1;
    onChange(format12To24(nextH, min, period));
  };

  const changeMin = (delta) => {
    const nextM = (min + delta + 60) % 60;
    onChange(format12To24(h12, nextM, period));
  };

  const setQuickMin = (m) => {
    onChange(format12To24(h12, m, period));
  };

  const setPeriod = (p) => {
    onChange(format12To24(h12, min, p));
  };

  return (
    <View style={[styles.wrap, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}>
      {label ? (
        <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
      ) : null}

      <View style={styles.controlsRow}>
        {/* Hour Stepper */}
        <View style={styles.stepper}>
          <TouchableOpacity onPress={() => changeHour(1)} style={styles.stepBtn}>
            <Ionicons name="chevron-up" size={16} color={theme.accent} />
          </TouchableOpacity>
          <Text style={[styles.digits, { color: theme.text }]}>{pad2(h12)}</Text>
          <TouchableOpacity onPress={() => changeHour(-1)} style={styles.stepBtn}>
            <Ionicons name="chevron-down" size={16} color={theme.accent} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.colon, { color: theme.textMuted }]}>:</Text>

        {/* Minute Stepper */}
        <View style={styles.stepper}>
          <TouchableOpacity onPress={() => changeMin(5)} style={styles.stepBtn}>
            <Ionicons name="chevron-up" size={16} color={theme.accent} />
          </TouchableOpacity>
          <Text style={[styles.digits, { color: theme.text }]}>{pad2(min)}</Text>
          <TouchableOpacity onPress={() => changeMin(-5)} style={styles.stepBtn}>
            <Ionicons name="chevron-down" size={16} color={theme.accent} />
          </TouchableOpacity>
        </View>

        {/* AM / PM Segmented Toggle */}
        <View style={[styles.ampmWrap, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorderRecessed }]}>
          {['AM', 'PM'].map((p) => {
            const sel = period === p;
            return (
              <TouchableOpacity
                key={p}
                onPress={() => setPeriod(p)}
                style={[styles.ampmBtn, sel && { backgroundColor: theme.accent }]}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: sel ? '#FFFFFF' : theme.textMuted }}>
                  {p}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Quick Minute Chips */}
      <View style={styles.quickRow}>
        {[0, 15, 30, 45].map((qm) => {
          const sel = min === qm;
          return (
            <TouchableOpacity
              key={qm}
              onPress={() => setQuickMin(qm)}
              style={[
                styles.quickChip,
                {
                  backgroundColor: sel ? theme.accentSoft : theme.surfaceElevated,
                  borderColor: sel ? theme.accent : 'transparent',
                },
              ]}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: sel ? theme.accent : theme.textMuted }}>
                :{pad2(qm)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  stepper: {
    alignItems: 'center',
    minWidth: 46,
  },
  stepBtn: {
    padding: 4,
  },
  digits: {
    fontSize: 22,
    fontWeight: '800',
  },
  colon: {
    fontSize: 22,
    fontWeight: '800',
  },
  ampmWrap: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    gap: 2,
  },
  ampmBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
  },
  quickChip: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
});
