import React, { useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import NeuButton from './NeuButton';
import { getHolidaysForDate, getHolidaysForMonth } from '../data/holidays';
import {
  getRegionalCalendarLabel,
  getSecondaryCalendarInfo,
  getSecondaryCalendarMonthMap,
  resolveRegionalCalendarKey,
} from '../services/culturalCalendarService';
import { getMonthDaysMatrix } from '../services/taskWindowEngine';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function RegionalCalendarPopupModal({
  visible,
  onClose,
  onOpenFullCalendar,
  theme,
  country = 'India',
  state = 'Tamil Nadu',
  regionalMode = 'auto',
  todayStr,
  nowClock,
}) {
  const [calMonth, setCalMonth] = useState(nowClock.getMonth());
  const [calYear, setCalYear] = useState(nowClock.getFullYear());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const regionalKey = resolveRegionalCalendarKey(country, state, regionalMode);
  const regionalLabel =
    regionalKey === 'none' ? 'English Only' : getRegionalCalendarLabel(regionalKey);

  const monthCells = useMemo(() => getMonthDaysMatrix(calYear, calMonth), [calYear, calMonth]);
  const monthHolidays = useMemo(
    () => getHolidaysForMonth(calYear, calMonth, country, state),
    [calYear, calMonth, country, state]
  );
  const regionalMap = useMemo(
    () => getSecondaryCalendarMonthMap(calYear, calMonth, regionalKey, country, state),
    [calYear, calMonth, regionalKey, country, state]
  );
  const selectedRegional = useMemo(
    () => getSecondaryCalendarInfo(selectedDate, regionalKey, country, state),
    [selectedDate, regionalKey, country, state]
  );
  const selectedHolidays = useMemo(
    () => getHolidaysForDate(selectedDate, country, state),
    [selectedDate, country, state]
  );

  const shiftMonth = (delta) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.modalBackdrop }]}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accentBorder,
            },
          ]}
        >
          <View style={styles.topRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>
                ENGLISH + {regionalLabel.toUpperCase()}
              </Text>
              <Text style={[styles.monthTitle, { color: theme.text }]}>
                {MONTH_NAMES[calMonth]} {calYear}
              </Text>
            </View>
            <TouchableOpacity onPress={() => shiftMonth(-1)} style={[styles.iconBtn, { backgroundColor: theme.trackBg }]}>
              <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => shiftMonth(1)} style={[styles.iconBtn, { backgroundColor: theme.trackBg }]}>
              <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={[styles.iconBtn, { backgroundColor: theme.trackBg }]}>
              <Ionicons name="close" size={17} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {DAY_HEADERS.map((d, i) => (
              <Text key={`${d}-${i}`} style={[styles.weekCell, { color: theme.textSoft }]}>
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {monthCells.map((cell, idx) => {
              if (!cell) return <View key={`e-${idx}`} style={styles.dayCell} />;
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;
              const isHoliday = Boolean(monthHolidays[cell.dateStr]);
              const regInfo = regionalMap[cell.dateStr];
              return (
                <TouchableOpacity
                  key={cell.dateStr}
                  onPress={() => setSelectedDate(cell.dateStr)}
                  activeOpacity={0.75}
                  style={styles.dayCell}
                >
                  <View
                    style={[
                      styles.dayBubble,
                      isToday && !isSelected && { borderWidth: 1.5, borderColor: theme.accent },
                      isSelected && { backgroundColor: isHoliday ? '#EF4444' : theme.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        { color: isSelected ? '#FFFFFF' : isHoliday ? '#EF4444' : theme.text },
                        (isSelected || isToday || isHoliday) && { fontWeight: '800' },
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </View>
                  {regInfo && regInfo.shortLabel ? (
                    <Text
                      numberOfLines={1}
                      style={[styles.subText, { color: isHoliday ? '#EF4444' : theme.textSoft }]}
                    >
                      {regInfo.shortLabel}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.infoBox, { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed }]}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
              {selectedDate}
            </Text>
            {selectedRegional ? (
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.accent, marginTop: 2 }}>
                {selectedRegional.fullLabel}
              </Text>
            ) : null}
            {selectedHolidays.length > 0 ? (
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#EF4444', marginTop: 2 }}>
                ★ {selectedHolidays.map((h) => h.name).join(' · ')}
              </Text>
            ) : selectedRegional?.events?.length > 0 ? (
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#EF4444', marginTop: 2 }}>
                • {selectedRegional.events.join(' · ')}
              </Text>
            ) : (
              <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                {country}{state ? ` · ${state}` : ''}
              </Text>
            )}
          </View>

          <View style={styles.btnRow}>
            <NeuButton label="Close" size="sm" theme={theme} onPress={onClose} style={{ flex: 0.7 }} />
            <NeuButton
              label="Full Calendar & Reminders"
              variant="coral"
              size="sm"
              theme={theme}
              onPress={() => {
                onClose();
                if (onOpenFullCalendar) onOpenFullCalendar(selectedDate);
              }}
              style={{ flex: 1.3 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  card: { width: '100%', maxWidth: 380, borderRadius: 24, padding: 16, borderWidth: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  eyebrow: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7 },
  monthTitle: { fontSize: 17, fontWeight: '800', marginTop: 1 },
  iconBtn: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekCell: { flex: 1, textAlign: 'center', fontSize: 10.5, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.285%', alignItems: 'center', paddingVertical: 3 },
  dayBubble: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 12.5, fontWeight: '600' },
  subText: { fontSize: 7.5, fontWeight: '700', marginTop: 1, maxWidth: '94%' },
  infoBox: { borderRadius: 14, padding: 10, borderWidth: 1, marginTop: 10 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
});
