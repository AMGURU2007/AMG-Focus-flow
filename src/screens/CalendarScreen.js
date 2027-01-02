import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogoIcon from '../components/AppLogoIcon';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import ReminderFormModal from '../components/ReminderFormModal';
import TaskFormModal from '../components/TaskFormModal';
import { useApp } from '../context/AppContext';
import { getHolidaysForDate, getHolidaysForMonth } from '../data/holidays';
import {
  REGIONAL_CALENDARS,
  getRegionalCalendarLabel,
  getSecondaryCalendarInfo,
  getSecondaryCalendarMonthMap,
  resolveRegionalCalendarKey,
} from '../services/culturalCalendarService';
import {
  formatDateYYYYMMDD,
  formatHoursMinutes,
  formatTime12h,
  formatTimeHHMM,
  getMonthDaysMatrix,
} from '../services/taskWindowEngine';
import { hexToRgba } from '../theme/tokens';
import ScheduleScanSheet from '../features/scheduleImport/ScheduleScanSheet';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function CalendarScreen({ route, navigation }) {
  const {
    theme,
    tracks,
    trackMap,
    tasks,
    workLogs,
    reminders,
    addReminderItem,
    toggleReminderDone,
    removeReminderItem,
    saveSettingValue,
    settings,
    todayStr,
    nowClock,
    saveTask,
    completeTaskById,
    uncompleteTaskById,
    removeTask,
    registerTourTarget,
  } = useApp();

  const [selectedDate, setSelectedDate] = useState(route?.params?.selectedDate || todayStr);
  const [calMonth, setCalMonth] = useState(nowClock.getMonth());
  const [calYear, setCalYear] = useState(nowClock.getFullYear());
  const [modalVisible, setModalVisible] = useState(false);
  const [reminderModalVisible, setReminderModalVisible] = useState(false);
  const [regionModalVisible, setRegionModalVisible] = useState(false);
  const [scanSheetVisible, setScanSheetVisible] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const regionalMode = settings.regional_calendar_mode || 'auto';
  const secondaryCal = resolveRegionalCalendarKey(
    settings.user_country || 'India',
    settings.user_state || 'Tamil Nadu',
    regionalMode
  );

  const [prevIncomingDate, setPrevIncomingDate] = useState(route?.params?.selectedDate || null);
  const incomingDate = route?.params?.selectedDate || null;
  if (incomingDate && incomingDate !== prevIncomingDate) {
    setPrevIncomingDate(incomingDate);
    setSelectedDate(incomingDate);
    const [y, m] = incomingDate.split('-').map(Number);
    if (y && m) {
      setCalYear(y);
      setCalMonth(m - 1);
    }
  }

  const monthCells = useMemo(() => getMonthDaysMatrix(calYear, calMonth), [calYear, calMonth]);

  const monthHolidays = useMemo(
    () =>
      getHolidaysForMonth(
        calYear,
        calMonth,
        settings.user_country || 'India',
        settings.user_state || 'Tamil Nadu'
      ),
    [calYear, calMonth, settings.user_country, settings.user_state]
  );

  const selectedDayHolidays = useMemo(
    () =>
      getHolidaysForDate(
        selectedDate,
        settings.user_country || 'India',
        settings.user_state || 'Tamil Nadu'
      ),
    [selectedDate, settings.user_country, settings.user_state]
  );

  const secondaryMonthMap = useMemo(
    () =>
      getSecondaryCalendarMonthMap(
        calYear,
        calMonth,
        secondaryCal,
        settings.user_country || 'India',
        settings.user_state || 'Tamil Nadu'
      ),
    [calYear, calMonth, secondaryCal, settings.user_country, settings.user_state]
  );

  const selectedSecondaryInfo = useMemo(
    () =>
      getSecondaryCalendarInfo(
        selectedDate,
        secondaryCal,
        settings.user_country || 'India',
        settings.user_state || 'Tamil Nadu'
      ),
    [selectedDate, secondaryCal, settings.user_country, settings.user_state]
  );

  const dayReminders = useMemo(
    () =>
      (reminders || []).filter(
        (r) => Number(r.repeat_daily) === 1 || r.reminder_date === selectedDate
      ),
    [reminders, selectedDate]
  );

  const dotsByDate = useMemo(() => {
    const map = {};
    const pushDot = (dStr, color) => {
      if (!dStr) return;
      if (!map[dStr]) map[dStr] = [];
      if (!map[dStr].includes(color) && map[dStr].length < 4) {
        map[dStr].push(color);
      }
    };
    Object.keys(monthHolidays).forEach((dStr) => {
      pushDot(dStr, '#EF4444');
    });
    tasks.forEach((tk) => {
      pushDot(tk.scheduled_date, trackMap[Number(tk.track_id)]?.color_hex || theme.accent);
    });
    workLogs.forEach((lg) => {
      if (Number(lg.duration_minutes) <= 0) return;
      const dStr = formatDateYYYYMMDD(new Date(Number(lg.start_ts)));
      pushDot(dStr, trackMap[Number(lg.track_id)]?.color_hex || theme.accent);
    });
    return map;
  }, [monthHolidays, tasks, workLogs, trackMap, theme.accent]);

  const dayTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.scheduled_date === selectedDate)
        .sort((a, b) => String(a.due_time).localeCompare(String(b.due_time))),
    [tasks, selectedDate]
  );

  const dayLogs = useMemo(
    () =>
      workLogs.filter(
        (lg) =>
          Number(lg.duration_minutes) > 0 &&
          formatDateYYYYMMDD(new Date(Number(lg.start_ts))) === selectedDate
      ),
    [workLogs, selectedDate]
  );

  const dayTotalMin = dayLogs.reduce((sum, l) => sum + (Number(l.duration_minutes) || 0), 0);

  const shiftMonth = (delta) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <AppLogoIcon size={34} theme={theme} showRing />
            <View>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>AMG FOCUS FLOW</Text>
              <Text style={[styles.title, { color: theme.text }]}>Calendar</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => setScanSheetVisible(true)}
              accessibilityLabel="Upload or Scan Schedule"
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.accentSoft,
                borderWidth: 1,
                borderColor: theme.accentBorder,
              }}
            >
              <Ionicons name="cloud-upload-outline" size={17} color={theme.accent} />
            </TouchableOpacity>
            <NeuButton
              size="sm"
              variant="coral"
              theme={theme}
              onPress={() => {
                if (tracks.length === 0) {
                  Alert.alert(
                    'No Tracks Yet',
                    'Create your first track in Editor before adding tasks.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Open Editor', onPress: () => navigation.navigate('Settings') },
                    ]
                  );
                  return;
                }
                setEditingTask(null);
                setModalVisible(true);
              }}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 }}>
                Add Task for Date
              </Text>
            </NeuButton>
          </View>
        </View>

        <View
          ref={(el) => registerTourTarget('calendar_grid', el)}
          collapsable={false}
          style={{ marginBottom: 16 }}
        >
          <NeuCard theme={theme} radius={24} padding={16}>
          <View style={styles.calHeader}>
            <Text style={[styles.monthLabel, { color: theme.text }]}>
              {MONTH_NAMES[calMonth]} {calYear}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={() => shiftMonth(-1)}
                style={[styles.navBtn, { backgroundColor: theme.trackBg }]}
              >
                <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setCalYear(nowClock.getFullYear());
                  setCalMonth(nowClock.getMonth());
                  setSelectedDate(todayStr);
                }}
                style={[styles.todayBtn, { backgroundColor: theme.trackBg }]}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => shiftMonth(1)}
                style={[styles.navBtn, { backgroundColor: theme.trackBg }]}
              >
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => setRegionModalVisible(true)}
            style={[
              styles.regionDropdownPill,
              {
                backgroundColor: theme.accentSoft,
                borderColor: theme.accentBorder,
              },
            ]}
          >
            <Ionicons name="globe-outline" size={13} color={theme.accent} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent, flex: 1 }} numberOfLines={1}>
              English (Mandatory) + {secondaryCal === 'none' ? 'No Regional' : getRegionalCalendarLabel(secondaryCal)}
            </Text>
            <Ionicons name="chevron-down" size={14} color={theme.accent} />
          </TouchableOpacity>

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
              const secInfo = secondaryMonthMap[cell.dateStr];
              const dots = dotsByDate[cell.dateStr] || [];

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
                      isSelected && {
                        backgroundColor: isHoliday ? '#EF4444' : theme.accent,
                        shadowColor: isHoliday ? '#EF4444' : theme.accent,
                        shadowOpacity: 0.4,
                        shadowRadius: 8,
                        shadowOffset: { width: 0, height: 3 },
                        elevation: 5,
                      },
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
                  {secInfo && secInfo.shortLabel ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.subCalText,
                        { color: isHoliday ? '#EF4444' : theme.textSoft },
                      ]}
                    >
                      {secInfo.shortLabel}
                    </Text>
                  ) : null}
                  <View style={styles.dotRow}>
                    {dots.map((c, ci) => (
                      <View key={`${cell.dateStr}-${ci}`} style={[styles.dot, { backgroundColor: c }]} />
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>
        </View>

        {selectedSecondaryInfo ? (
          <NeuCard theme={theme} radius={16} padding={12} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: theme.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="calendar-outline" size={16} color={theme.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>
                  {selectedSecondaryInfo.fullLabel}
                </Text>
                {selectedSecondaryInfo.events && selectedSecondaryInfo.events.length > 0 ? (
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#EF4444', marginTop: 2 }}>
                    {selectedSecondaryInfo.events.join(' · ')}
                  </Text>
                ) : (
                  <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 1 }}>
                    {getRegionalCalendarLabel(secondaryCal)}
                  </Text>
                )}
              </View>
            </View>
          </NeuCard>
        ) : null}

        {selectedDayHolidays.length > 0 ? (
          <NeuCard
            theme={theme}
            radius={16}
            padding={12}
            style={{ marginBottom: 12, borderColor: 'rgba(239, 68, 68, 0.45)', borderWidth: 1 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(239, 68, 68, 0.16)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="star" size={16} color="#EF4444" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#EF4444' }}>
                  {selectedDayHolidays.map((h) => h.name).join(' · ')}
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 1 }}>
                  {settings.user_state}, {settings.user_country} Holiday
                </Text>
              </View>
            </View>
          </NeuCard>
        ) : null}

        {/* Reminders Section (Free native notifications) */}
        <View style={[styles.sectionHeader, { marginTop: 2 }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Reminders ({dayReminders.length})
          </Text>
          <TouchableOpacity
            onPress={() => setReminderModalVisible(true)}
            style={[styles.addRemBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
          >
            <Ionicons name="alarm-outline" size={13} color={theme.accent} />
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
              + Add Reminder
            </Text>
          </TouchableOpacity>
        </View>
        {dayReminders.length === 0 ? (
          <NeuCard theme={theme} radius={16} padding={12} style={{ marginBottom: 14 }}>
            <Text style={{ fontSize: 12, color: theme.textMuted, textAlign: 'center' }}>
              No reminders for {selectedDate}. Free device notifications (no SMS).
            </Text>
          </NeuCard>
        ) : (
          dayReminders.map((rem) => {
            const done = Number(rem.is_done) === 1;
            return (
              <NeuCard key={rem.id} theme={theme} radius={16} padding={11} style={{ marginBottom: 8 }}>
                <View style={styles.row}>
                  <TouchableOpacity
                    onPress={() => toggleReminderDone(rem.id, !done)}
                    style={[
                      styles.checkCircle,
                      done
                        ? { backgroundColor: theme.accent, borderColor: theme.accent }
                        : { borderColor: theme.accent },
                    ]}
                  >
                    {done ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.taskTitle,
                        { color: done ? theme.textMuted : theme.text, fontSize: 13.5 },
                        done && { textDecorationLine: 'line-through' },
                      ]}
                    >
                      {rem.title}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                      {Number(rem.repeat_daily) === 1 ? 'Daily · ' : `${rem.reminder_date} · `}
                      {formatTime12h(rem.reminder_time)}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => removeReminderItem(rem)}>
                    <Ionicons name="trash-outline" size={16} color={theme.danger} />
                  </TouchableOpacity>
                </View>
              </NeuCard>
            );
          })
        )}

        {/* Selected Day Tasks */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {selectedDate} · Tasks ({dayTasks.length})
          </Text>
          {dayTotalMin > 0 ? (
            <Text style={[styles.loggedPill, { color: theme.accent }]}>
              {formatHoursMinutes(dayTotalMin)} logged
            </Text>
          ) : null}
        </View>

        {dayTasks.length === 0 ? (
          <NeuCard theme={theme} radius={18} padding={16} style={{ marginBottom: 14 }}>
            <Text style={{ fontSize: 13, color: theme.textMuted, textAlign: 'center' }}>
              No tasks scheduled for {selectedDate}.
            </Text>
          </NeuCard>
        ) : (
          dayTasks.map((task) => {
            const tr = trackMap[Number(task.track_id)];
            const color = tr?.color_hex || theme.accent;
            const done = Number(task.is_completed) === 1;
            return (
              <NeuCard key={task.id} theme={theme} radius={18} padding={13} style={{ marginBottom: 10 }}>
                <View style={styles.row}>
                  <TouchableOpacity
                    onPress={() => (done ? uncompleteTaskById(task.id) : completeTaskById(task.id))}
                    style={[
                      styles.checkCircle,
                      done
                        ? { backgroundColor: theme.accent, borderColor: theme.accent }
                        : { borderColor: theme.textSoft },
                    ]}
                  >
                    {done ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={() => {
                      setEditingTask(task);
                      setModalVisible(true);
                    }}
                  >
                    <Text
                      style={[
                        styles.taskTitle,
                        { color: done ? theme.textMuted : theme.text },
                        done && { textDecorationLine: 'line-through' },
                      ]}
                    >
                      {task.title}
                    </Text>
                    <View style={styles.metaRow}>
                      <View style={[styles.tag, { backgroundColor: hexToRgba(color, 0.16) }]}>
                        <Text style={[styles.tagText, { color }]}>{tr?.name || 'Track'}</Text>
                      </View>
                      <Text style={{ fontSize: 11, color: theme.textSoft, fontWeight: '600' }}>
                        Window {task.visible_from_time}–{task.due_time}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                    {formatTime12h(task.due_time)}
                  </Text>
                </View>
              </NeuCard>
            );
          })
        )}

        {/* Selected Day Work Logs */}
        <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 10, marginBottom: 10 }]}>
          Work Logs ({dayLogs.length})
        </Text>
        {dayLogs.length === 0 ? (
          <NeuCard theme={theme} radius={18} padding={16}>
            <Text style={{ fontSize: 13, color: theme.textMuted, textAlign: 'center' }}>
              No focus sessions recorded on this date.
            </Text>
          </NeuCard>
        ) : (
          dayLogs.map((log) => {
            const tr = trackMap[Number(log.track_id)];
            const color = tr?.color_hex || theme.accent;
            return (
              <NeuCard key={log.id} theme={theme} radius={18} padding={13} style={{ marginBottom: 10 }}>
                <View style={styles.row}>
                  <View style={[styles.logDot, { backgroundColor: color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.taskTitle, { color: theme.text }]}>
                      {tr?.name || 'Focus Session'}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>
                      {formatTimeHHMM(new Date(Number(log.start_ts)))}
                      {log.note ? ` · ${log.note}` : ''}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '800', color }}>
                    {formatHoursMinutes(log.duration_minutes)}
                  </Text>
                </View>
              </NeuCard>
            );
          })
        )}
      </ScrollView>

      <TaskFormModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={saveTask}
        onDelete={removeTask}
        editingTask={editingTask}
        initialDate={selectedDate}
        tracks={tracks}
        defaultLeadMinutes={Number(settings.default_lead_minutes || 120)}
        theme={theme}
      />

      <ReminderFormModal
        visible={reminderModalVisible}
        onClose={() => setReminderModalVisible(false)}
        onSave={addReminderItem}
        initialDate={selectedDate}
        theme={theme}
      />

      {/* Single Regional Calendar Dropdown Modal */}
      <Modal
        visible={regionModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRegionModalVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setRegionModalVisible(false)}
          style={{
            flex: 1,
            backgroundColor: theme.modalBackdrop,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 22,
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 360,
              maxHeight: '75%',
              backgroundColor: theme.surfaceElevated,
              borderRadius: 22,
              padding: 18,
              borderWidth: 1,
              borderColor: theme.accentBorder,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text, marginBottom: 4 }}>
              Regional Calendar
            </Text>
            <Text style={{ fontSize: 11.5, color: theme.textMuted, marginBottom: 10 }}>
              English (Gregorian) is always mandatory. Auto-matches your Sign-In Country & State.
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {REGIONAL_CALENDARS.map((cal) => {
                const selected = regionalMode === cal.key;
                const autoTarget =
                  cal.key === 'auto'
                    ? ` → ${getRegionalCalendarLabel(
                        resolveRegionalCalendarKey(settings.user_country, settings.user_state, 'auto')
                      )}`
                    : '';
                return (
                  <TouchableOpacity
                    key={cal.key}
                    onPress={async () => {
                      await saveSettingValue('regional_calendar_mode', cal.key);
                      setRegionModalVisible(false);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: 12,
                      paddingVertical: 11,
                      borderRadius: 12,
                      marginBottom: 6,
                      backgroundColor: selected ? theme.accentSoft : theme.trackBg,
                      borderWidth: 1,
                      borderColor: selected ? theme.accent : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '700',
                        color: selected ? theme.accent : theme.text,
                        flex: 1,
                      }}
                    >
                      {cal.label}{autoTarget}
                    </Text>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={18} color={theme.accent} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {scanSheetVisible ? (
        <ScheduleScanSheet
          visible={scanSheetVisible}
          onClose={() => setScanSheetVisible(false)}
          theme={theme}
          settings={settings}
          onOpenAiPackSettings={() => navigation.navigate('Settings')}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '800',
  },
  navBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtn: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  regionDropdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  subCalText: {
    fontSize: 7.5,
    fontWeight: '700',
    marginTop: 1,
    maxWidth: '96%',
  },
  addRemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  weekCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    alignItems: 'center',
    paddingVertical: 4,
  },
  dayBubble: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontSize: 13,
    fontWeight: '600',
  },
  dotRow: {
    flexDirection: 'row',
    gap: 2,
    height: 6,
    marginTop: 2,
    alignItems: 'center',
  },
  dot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  loggedPill: {
    fontSize: 12,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  logDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
