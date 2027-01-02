import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppLogoIcon from '../components/AppLogoIcon';
import FocusToolsModal from '../components/FocusToolsModal';
import ModeBadge from '../components/ModeBadge';
import NeuButton from '../components/NeuButton';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import SmartStarterStrip, { SMART_TASK_STARTERS } from '../components/SmartStarterStrip';
import TaskFormModal from '../components/TaskFormModal';
import ScheduleScanSheet from '../features/scheduleImport/ScheduleScanSheet';
import { useApp } from '../context/AppContext';
import { getHolidaysForMonth } from '../data/holidays';
import {
  requestNotificationPermissions,
  scheduleSingleRoutineStartNotification,
  syncDailyRoutineAlerts,
} from '../services/notificationService';
import {
  computeActiveWindowLabel,
  formatTime12h,
  getCompletedTasks,
  getMonthDaysMatrix,
  getUpcomingTasks,
} from '../services/taskWindowEngine';
import { hexToRgba } from '../theme/tokens';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function TasksScreen({ navigation }) {
  const {
    theme,
    tracks,
    trackMap,
    tasks,
    activeWindowTasks,
    settings,
    todayStr,
    currentTimeStr,
    nowClock,
    saveTask,
    completeTaskById,
    uncompleteTaskById,
    markTaskAttendanceStatus,
    createRoutineFromTasks,
    stopRoutine,
    pendingCheckTasks,
    activeRoutines,
    removeTask,
    registerTourTarget,
    exams,
    addExamItem,
    removeExamItem,
    addExamTopicItem,
    toggleExamTopicItem,
    removeExamTopicItem,
    toggleTaskMitItem,
  } = useApp();

  const [focusToolsVisible, setFocusToolsVisible] = useState(false);
  const [focusToolsTab, setFocusToolsTab] = useState('pomodoro');
  const [scanSheetVisible, setScanSheetVisible] = useState(false);
  const [scanInitialType, setScanInitialType] = useState('timetable');
  const [examFormOpen, setExamFormOpen] = useState(false);
  const [examTitleDraft, setExamTitleDraft] = useState('');
  const [examDateDraft, setExamDateDraft] = useState(() => {
    const d = new Date(Date.now() + 21 * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [topicDrafts, setTopicDrafts] = useState({});
  const [expandedExamId, setExpandedExamId] = useState(null);

  const [routineSelectMode, setRoutineSelectMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [routineNameDraft, setRoutineNameDraft] = useState('Morning Routine');

  const [segment, setSegment] = useState('active'); // 'active' | 'upcoming'
  const [calMonth, setCalMonth] = useState(nowClock.getMonth());
  const [calYear, setCalYear] = useState(nowClock.getFullYear());
  const [showCompleted, setShowCompleted] = useState(false);

  const [taskModalVisible, setTaskModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const upcomingTasks = useMemo(
    () => getUpcomingTasks(tasks, todayStr, currentTimeStr),
    [tasks, todayStr, currentTimeStr]
  );

  const completedTasks = useMemo(() => getCompletedTasks(tasks), [tasks]);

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

  const dotsByDate = useMemo(() => {
    const map = {};
    Object.keys(monthHolidays).forEach((dStr) => {
      map[dStr] = ['#EF4444'];
    });
    tasks.forEach((tk) => {
      if (!tk.scheduled_date) return;
      const color = trackMap[Number(tk.track_id)]?.color_hex || theme.accent;
      if (!map[tk.scheduled_date]) map[tk.scheduled_date] = [];
      if (!map[tk.scheduled_date].includes(color) && map[tk.scheduled_date].length < 3) {
        map[tk.scheduled_date].push(color);
      }
    });
    return map;
  }, [monthHolidays, tasks, trackMap, theme.accent]);

  const windowLabel = computeActiveWindowLabel(activeWindowTasks, currentTimeStr);

  // Thinking Kit: Sunsama-style Realistic Daily Cognitive Capacity & Top-3 MIT Meter
  const cognitiveCapacity = useMemo(() => {
    const capMin = Math.max(120, Number(settings.daily_deep_cap_min || 360));
    let scheduledDeepMin = 0;
    let scheduledLightMin = 0;
    let mitCount = 0;

    tasks.forEach((t) => {
      if (Number(t.is_completed) === 1 || t.attendance_status === 'ABSENT') return;
      const isToday = t.task_type === 'ROUTINE' || t.scheduled_date === todayStr;
      if (!isToday) return;
      if (Number(t.is_mit) === 1) mitCount += 1;

      const startStr = t.from_time || t.visible_from_time || '09:00';
      const endStr = t.to_time || t.due_time || '10:00';
      const [sh, sm] = startStr.split(':').map(Number);
      const [eh, em] = endStr.split(':').map(Number);
      const dur = Math.max(15, Math.min(360, (eh * 60 + em) - (sh * 60 + sm) || 45));
      if (t.cognitive_load === 'LIGHT') scheduledLightMin += dur;
      else scheduledDeepMin += dur;
    });

    const totalMin = scheduledDeepMin + scheduledLightMin;
    const ratio = totalMin / capMin;
    return {
      capHrs: (capMin / 60).toFixed(1),
      totalHrs: (totalMin / 60).toFixed(1),
      deepHrs: (scheduledDeepMin / 60).toFixed(1),
      mitCount: Math.min(3, mitCount),
      ratio,
      overloaded: ratio > 1.05,
    };
  }, [tasks, todayStr, settings.daily_deep_cap_min]);

  const handleToggleMit = async (taskId) => {
    const res = await toggleTaskMitItem(taskId);
    if (!res?.ok && res?.reason === 'MAX_3_MIT') {
      Alert.alert(
        'Top-3 MIT Limit',
        'Human focus peaks when capped at 3 Most Important Tasks per day. Complete or unstar one first.'
      );
    }
  };

  const shiftMonth = (delta) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const handleQuickStartStarter = async (starter) => {
    let tid = tracks[0]?.id || null;
    if (!tid) {
      Alert.alert('No Track Yet', 'Create a focus track in Settings first, then tap + to add tasks.');
      return;
    }
    const nowHHMM = currentTimeStr || '09:00';
    const [hh, mm] = nowHHMM.split(':').map(Number);
    const total = (hh || 9) * 60 + (mm || 0) + (starter.durationMin || 50);
    const eh = String(Math.min(23, Math.floor(total / 60))).padStart(2, '0');
    const em = String(total % 60).padStart(2, '0');
    const endHHMM = `${eh}:${em}`;
    await saveTask({
      track_id: tid,
      title: starter.title,
      scheduled_date: todayStr,
      from_time: nowHHMM,
      to_time: endHHMM,
      visible_from_time: nowHHMM,
      due_time: endHHMM,
      pre_alert_minutes: 10,
      task_type: starter.task_type || 'NORMAL',
      priority: starter.is_mit ? 2 : 1,
      pin_to_widget: 1,
      is_mit: starter.is_mit ? 1 : 0,
      cognitive_load: starter.cognitive_load || 'DEEP',
    });
  };

  const handleOpenNewTask = () => {
    if (tracks.length === 0) {
      Alert.alert(
        'No Tracks Yet',
        'Create your first track in the Editor tab before adding tasks.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Editor', onPress: () => navigation.navigate('Settings') },
        ]
      );
      return;
    }
    setEditingTask(null);
    setTaskModalVisible(true);
  };

  const handleOpenEditTask = (task) => {
    setEditingTask(task);
    setTaskModalVisible(true);
  };

  const eveningAlertLabel = formatTime12h(settings.incomplete_alert_time || '18:00');

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <AppLogoIcon size={34} theme={theme} showRing />
            <View>
              <View style={styles.brandRow}>
                <View style={[styles.brandDot, { backgroundColor: theme.accent }]} />
                <Text style={[styles.brandText, { color: theme.accent }]}>AMG FOCUS FLOW</Text>
              </View>
              <Text style={[styles.pageTitle, { color: theme.text }]}>Tasks & Schedule</Text>
              <ModeBadge
                settings={settings}
                theme={theme}
                compact
                showScheduleHint
                style={{ marginTop: 3 }}
              />
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                setScanInitialType('timetable');
                setScanSheetVisible(true);
              }}
              accessibilityLabel="Upload or Scan Schedule"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: theme.accent,
              }}
            >
              <Ionicons name="cloud-upload-outline" size={14} color="#FFFFFF" />
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' }}>
                Upload
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                setFocusToolsTab('pomodoro');
                setFocusToolsVisible(true);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: theme.accentSoft,
                borderWidth: 1,
                borderColor: theme.accentBorder,
              }}
            >
              <Ionicons name="timer-outline" size={14} color={theme.accent} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>
                Pomodoro & Yoga
              </Text>
            </TouchableOpacity>
            <NeuButton
              variant="coral"
              circular
              diameter={46}
              theme={theme}
              onPress={handleOpenNewTask}
              accessibilityLabel="Add new task"
            >
              <Ionicons name="add" size={26} color="#FFFFFF" />
            </NeuButton>
          </View>
        </View>

        {/* Recessed Segmented Pill */}
        <View ref={(el) => registerTourTarget('tasks_segment', el)} collapsable={false}>
        <NeuRecessed theme={theme} radius={999} padding={4} style={styles.segmentWrap}>
          <TouchableOpacity
            onPress={() => setSegment('active')}
            activeOpacity={0.85}
            style={[
              styles.segmentBtn,
              segment === 'active' && {
                backgroundColor: theme.accent,
                shadowColor: theme.accent,
                shadowOpacity: 0.35,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 3 },
                elevation: 4,
              },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: segment === 'active' ? '#FFFFFF' : theme.textMuted },
              ]}
            >
              Active Now
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setSegment('upcoming')}
            activeOpacity={0.85}
            style={[
              styles.segmentBtn,
              segment === 'upcoming' && {
                backgroundColor: theme.accent,
                elevation: 4,
              },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: segment === 'upcoming' ? '#FFFFFF' : theme.textMuted },
              ]}
            >
              Upcoming
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Calendar')}
            activeOpacity={0.85}
            style={styles.segmentBtn}
          >
            <Text style={[styles.segmentText, { color: theme.textMuted }]}>Calendar</Text>
          </TouchableOpacity>
        </NeuRecessed>
        </View>

        {/* Compact Monthly Calendar Card */}
        <NeuCard theme={theme} radius={24} padding={16} style={styles.calendarCard}>
          <View style={styles.calHeader}>
            <Text style={[styles.calMonthText, { color: theme.text }]}>
              {MONTH_NAMES[calMonth]} {calYear}
            </Text>
            <View style={styles.calNavRow}>
              <TouchableOpacity
                onPress={() => shiftMonth(-1)}
                style={[styles.calNavBtn, { backgroundColor: theme.trackBg }]}
              >
                <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => shiftMonth(1)}
                style={[styles.calNavBtn, { backgroundColor: theme.trackBg }]}
              >
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.weekHeaderRow}>
            {DAY_HEADERS.map((d, i) => (
              <Text key={`${d}-${i}`} style={[styles.weekHeaderCell, { color: theme.textSoft }]}>
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.gridWrap}>
            {monthCells.map((cell, idx) => {
              if (!cell) {
                return <View key={`empty-${idx}`} style={styles.dayCell} />;
              }
              const isToday = cell.dateStr === todayStr;
              const dots = dotsByDate[cell.dateStr] || [];
              return (
                <TouchableOpacity
                  key={cell.dateStr}
                  activeOpacity={0.75}
                  onPress={() => navigation.navigate('Calendar', { selectedDate: cell.dateStr })}
                  style={styles.dayCell}
                >
                  <View
                    style={[
                      styles.dayBubble,
                      isToday && {
                        backgroundColor: theme.accent,
                        shadowColor: theme.accent,
                        shadowOpacity: 0.45,
                        shadowRadius: 8,
                        shadowOffset: { width: 0, height: 3 },
                        elevation: 5,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        { color: isToday ? '#FFFFFF' : theme.text },
                        isToday && { fontWeight: '800' },
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </View>
                  <View style={styles.dotRow}>
                    {dots.map((c, ci) => (
                      <View
                        key={`${cell.dateStr}-dot-${ci}`}
                        style={[styles.tinyDot, { backgroundColor: c }]}
                      />
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </NeuCard>

        {/* Task List Section */}
        {/* Post-End Completion Check Prompt (Done vs Absent) */}
        {pendingCheckTasks && pendingCheckTasks.length > 0 ? (
          <NeuCard theme={theme} radius={18} padding={12} style={{ marginBottom: 14, borderColor: theme.accent, borderWidth: 1 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.accent, marginBottom: 6 }}>
              Completion Check ({pendingCheckTasks.length})
            </Text>
            {pendingCheckTasks.slice(0, 3).map((pt) => (
              <View
                key={`chk-${pt.id}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingVertical: 6,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: theme.border,
                }}
              >
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.text }}>
                  {pt.title}
                </Text>
                <TouchableOpacity
                  onPress={() => markTaskAttendanceStatus(pt.id, 'COMPLETED')}
                  style={{ backgroundColor: '#10B981', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' }}>Done</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => markTaskAttendanceStatus(pt.id, 'ABSENT')}
                  style={{ backgroundColor: theme.danger, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' }}>Absent</Text>
                </TouchableOpacity>
              </View>
            ))}
          </NeuCard>
        ) : null}

        {/* Active Routines Strip */}
        {activeRoutines && activeRoutines.length > 0 ? (
          <NeuCard theme={theme} radius={18} padding={12} style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text, marginBottom: 6 }}>
              Active Daily Routines ({activeRoutines.length})
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {activeRoutines.map((rt) => (
                  <View
                    key={rt.name}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: theme.accentSoft,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 999,
                    }}
                  >
                    <Ionicons name="repeat" size={12} color={theme.accent} />
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                      {rt.name} ({rt.items.length})
                    </Text>
                    <TouchableOpacity onPress={() => stopRoutine(rt.name)}>
                      <Ionicons name="stop-circle-outline" size={15} color={theme.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </ScrollView>
          </NeuCard>
        ) : null}

        {/* Multi-Select Combine into Routine Bar */}
        {/* Cognitive Capacity & Top-3 MIT Pacing Bar */}
        <NeuCard theme={theme} radius={18} padding={12} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons
                name={cognitiveCapacity.overloaded ? 'warning-outline' : 'sparkles-outline'}
                size={14}
                color={cognitiveCapacity.overloaded ? '#EF4444' : '#10B981'}
              />
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                Cognitive Load: {cognitiveCapacity.totalHrs}h / {cognitiveCapacity.capHrs}h Cap
              </Text>
            </View>
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#F59E0B' }}>
              ⭐ {cognitiveCapacity.mitCount}/3 MITs · ⚡ {cognitiveCapacity.deepHrs}h Deep
            </Text>
          </View>
          <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 7 }}>
            <View
              style={{
                height: '100%',
                width: `${Math.max(4, Math.min(100, Math.round(cognitiveCapacity.ratio * 100)))}%`,
                backgroundColor: cognitiveCapacity.overloaded ? '#EF4444' : cognitiveCapacity.ratio > 0.82 ? '#F59E0B' : '#10B981',
                borderRadius: 999,
              }}
            />
          </NeuRecessed>
          {cognitiveCapacity.overloaded ? (
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#EF4444', marginTop: 5 }}>
              Over-scheduled today — focus on your ⭐ Top-3 MITs first to prevent burnout.
            </Text>
          ) : null}
        </NeuCard>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <TouchableOpacity
            onPress={() => {
              setRoutineSelectMode((v) => !v);
              setSelectedTaskIds([]);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: routineSelectMode ? theme.accent : theme.trackBg,
            }}
          >
            <Ionicons name="repeat" size={13} color={routineSelectMode ? '#FFFFFF' : theme.accent} />
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: routineSelectMode ? '#FFFFFF' : theme.text }}>
              {routineSelectMode ? 'Cancel Routine Select' : 'Create Routine (Multi-Select)'}
            </Text>
          </TouchableOpacity>
        </View>

        {routineSelectMode ? (
          <NeuCard theme={theme} radius={16} padding={12} style={{ marginBottom: 12 }}>
            <NeuRecessed theme={theme} radius={12} padding={3} style={{ marginBottom: 8 }}>
              <TextInput
                value={routineNameDraft}
                onChangeText={setRoutineNameDraft}
                placeholder="Routine name (e.g., Morning Flow)"
                placeholderTextColor={theme.textSoft}
                style={{ paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, fontWeight: '700', color: theme.text }}
              />
            </NeuRecessed>
            <NeuButton
              size="sm"
              variant="coral"
              theme={theme}
              label={`Combine ${selectedTaskIds.length} Selected into Daily Routine`}
              onPress={async () => {
                if (selectedTaskIds.length === 0) {
                  Alert.alert('Select Tasks', 'Tap 1 to 6 tasks below to combine them into a Routine.');
                  return;
                }
                await requestNotificationPermissions();
                await createRoutineFromTasks(selectedTaskIds, routineNameDraft);
                setRoutineSelectMode(false);
                setSelectedTaskIds([]);
              }}
            />
          </NeuCard>
        ) : null}

        {segment === 'active' ? (
          <>
            <View style={styles.sectionHeader}>
              <Ionicons name="time-outline" size={16} color={theme.textMuted} />
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Active Window ({windowLabel})
              </Text>
            </View>

            {activeWindowTasks.length === 0 ? (
              <NeuCard theme={theme} radius={20} padding={20} style={{ alignItems: 'center' }}>
                <Ionicons
                  name={tracks.length === 0 ? 'add-circle-outline' : 'checkmark-done-circle-outline'}
                  size={34}
                  color={tracks.length === 0 ? theme.accent : theme.success}
                />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {tracks.length === 0 ? 'No tracks yet' : 'Clear window right now'}
                </Text>
                <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                  {tracks.length === 0
                    ? 'Create your first track in Settings, then tap + to schedule tasks.'
                    : `No tasks due at ${currentTimeStr}. Launch a smart starter block below:`}
                </Text>
                {tracks.length > 0 ? (
                  <View style={{ width: '100%', marginTop: 8 }}>
                    <SmartStarterStrip
                      items={SMART_TASK_STARTERS}
                      onSelect={handleQuickStartStarter}
                      theme={theme}
                      heading=""
                    />
                  </View>
                ) : null}
              </NeuCard>
            ) : (
              activeWindowTasks.map((task) => {
                const tr = trackMap[Number(task.track_id)];
                const color = tr?.color_hex || theme.accent;
                return (
                  <NeuCard key={task.id} theme={theme} radius={20} padding={14} style={styles.taskCard}>
                    <View style={styles.taskRow}>
                      <TouchableOpacity
                        onPress={() => {
                          if (routineSelectMode) {
                            setSelectedTaskIds((prev) =>
                              prev.includes(task.id)
                                ? prev.filter((id) => id !== task.id)
                                : prev.length < 6
                                  ? [...prev, task.id]
                                  : prev
                            );
                          } else {
                            completeTaskById(task.id);
                          }
                        }}
                        activeOpacity={0.7}
                        accessibilityLabel={`Complete ${task.title}`}
                        style={[
                          styles.checkCircle,
                          routineSelectMode && selectedTaskIds.includes(task.id)
                            ? { backgroundColor: theme.accent, borderColor: theme.accent }
                            : { borderColor: theme.textSoft },
                        ]}
                      >
                        {routineSelectMode && selectedTaskIds.includes(task.id) ? (
                          <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                        ) : null}
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        activeOpacity={0.8}
                        onPress={() => handleOpenEditTask(task)}
                      >
                        <View style={styles.taskTitleRow}>
                          <Text style={[styles.taskTitle, { color: theme.text }]} numberOfLines={1}>
                            {task.title}
                          </Text>
                          {Number(task.pin_to_widget) === 1 ? (
                            <Ionicons name="pin" size={13} color={theme.accent} />
                          ) : null}
                        </View>
                        <View
                          style={[
                            styles.trackTag,
                            { backgroundColor: hexToRgba(color, 0.16) },
                          ]}
                        >
                          <Text style={[styles.trackTagText, { color }]}>
                            {task.cognitive_load === 'LIGHT' ? '🍃 ' : '⚡ '}
                            {task.task_type === 'ROUTINE' ? `Routine · ${tr?.name || 'Daily'}` : tr?.name || 'Track'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleToggleMit(task.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      >
                        <Ionicons
                          name={Number(task.is_mit) === 1 ? 'star' : 'star-outline'}
                          size={18}
                          color={Number(task.is_mit) === 1 ? '#F59E0B' : theme.textSoft}
                        />
                      </TouchableOpacity>
                      {task.attendance_status === 'ABSENT' ? (
                        <View style={{ backgroundColor: 'rgba(239,68,68,0.16)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                          <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#EF4444' }}>ABSENT</Text>
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.duePill,
                            { backgroundColor: theme.trackBg, borderColor: theme.highlight },
                          ]}
                        >
                          <Text style={[styles.duePillText, { color: theme.textMuted }]}>
                            {formatTime12h(task.to_time || task.due_time)}
                          </Text>
                        </View>
                      )}
                    </View>
                  </NeuCard>
                );
              })
            )}
          </>
        ) : (
          <>
            <View style={styles.sectionHeader}>
              <Ionicons name="layers-outline" size={16} color={theme.textMuted} />
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Upcoming & Outside Window ({upcomingTasks.length})
              </Text>
            </View>

            {upcomingTasks.length === 0 ? (
              <NeuCard theme={theme} radius={20} padding={18} style={{ alignItems: 'center' }}>
                <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                  No upcoming tasks scheduled yet. Add one in 1 tap:
                </Text>
                {tracks.length > 0 ? (
                  <View style={{ width: '100%', marginTop: 8 }}>
                    <SmartStarterStrip
                      items={SMART_TASK_STARTERS}
                      onSelect={handleQuickStartStarter}
                      theme={theme}
                      heading=""
                    />
                  </View>
                ) : null}
              </NeuCard>
            ) : (
              upcomingTasks.map((task) => {
                const tr = trackMap[Number(task.track_id)];
                const color = tr?.color_hex || theme.accent;
                return (
                  <NeuCard key={task.id} theme={theme} radius={20} padding={14} style={styles.taskCard}>
                    <View style={styles.taskRow}>
                      <TouchableOpacity
                        onPress={() => completeTaskById(task.id)}
                        style={[styles.checkCircle, { borderColor: theme.textSoft }]}
                      />
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => handleOpenEditTask(task)}
                      >
                        <Text style={[styles.taskTitle, { color: theme.text }]} numberOfLines={1}>
                          {task.title}
                        </Text>
                        <View style={styles.metaTagRow}>
                          <View
                            style={[
                              styles.trackTag,
                              { backgroundColor: hexToRgba(color, 0.16) },
                            ]}
                          >
                            <Text style={[styles.trackTagText, { color }]}>
                              {task.cognitive_load === 'LIGHT' ? '🍃 ' : '⚡ '}
                              {tr?.name || 'Track'}
                            </Text>
                          </View>
                          <Text style={[styles.windowHint, { color: theme.textSoft }]}>
                            {task.scheduled_date} · {task.visible_from_time}–{task.due_time}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleToggleMit(task.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      >
                        <Ionicons
                          name={Number(task.is_mit) === 1 ? 'star' : 'star-outline'}
                          size={18}
                          color={Number(task.is_mit) === 1 ? '#F59E0B' : theme.textSoft}
                        />
                      </TouchableOpacity>
                      {task.windowStatus === 'overdue' ? (
                        <View style={[styles.overduePill, { backgroundColor: hexToRgba(theme.danger, 0.15) }]}>
                          <Text style={{ fontSize: 10, fontWeight: '800', color: theme.danger }}>
                            DUE
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </NeuCard>
                );
              })
            )}

            {/* Collapsible Completed History */}
            <TouchableOpacity
              onPress={() => setShowCompleted((v) => !v)}
              style={styles.completedToggle}
            >
              <Text style={[styles.completedToggleText, { color: theme.textMuted }]}>
                Completed ({completedTasks.length})
              </Text>
              <Ionicons
                name={showCompleted ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={theme.textMuted}
              />
            </TouchableOpacity>

            {showCompleted
              ? completedTasks.map((task) => (
                  <NeuCard
                    key={`done-${task.id}`}
                    theme={theme}
                    radius={18}
                    padding={12}
                    style={[styles.taskCard, { opacity: 0.72 }]}
                  >
                    <View style={styles.taskRow}>
                      <TouchableOpacity
                        onPress={() => uncompleteTaskById(task.id)}
                        style={[
                          styles.checkCircle,
                          { backgroundColor: theme.accent, borderColor: theme.accent },
                        ]}
                      >
                        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                      </TouchableOpacity>
                      <Text
                        style={[
                          styles.taskTitle,
                          {
                            flex: 1,
                            color: theme.textMuted,
                            textDecorationLine: 'line-through',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {task.title}
                      </Text>
                      <TouchableOpacity onPress={() => removeTask(task.id)}>
                        <Ionicons name="trash-outline" size={17} color={theme.textSoft} />
                      </TouchableOpacity>
                    </View>
                  </NeuCard>
                ))
              : null}
          </>
        )}

        {/* Evening Alert Footer Badge */}
        {/* Exam Prep & Syllabus Tracker */}
        <View ref={(el) => registerTourTarget('tasks_exams', el)} collapsable={false} style={{ marginTop: 14 }}>
          <NeuCard theme={theme} radius={22} padding={14}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>
                  Exam Prep & Syllabus Tracker
                </Text>
                <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 1 }}>
                  Auto 1-3-7 spaced revision alerts when topics are completed
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => {
                    setScanInitialType('exam');
                    setScanSheetVisible(true);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 3,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: theme.accentSoft,
                    borderWidth: 1,
                    borderColor: theme.accentBorder,
                  }}
                >
                  <Ionicons name="camera-outline" size={12} color={theme.accent} />
                  <Text style={{ color: theme.accent, fontSize: 10, fontWeight: '800' }}>
                    Scan schedule
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setExamFormOpen((v) => !v)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: theme.accent,
                  }}
                >
                  <Ionicons name={examFormOpen ? 'close' : 'add'} size={13} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                    {examFormOpen ? 'Close' : 'Add Exam'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {examFormOpen ? (
              <View style={{ gap: 8, marginBottom: 12, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
                <NeuRecessed theme={theme} radius={12} padding={3}>
                  <TextInput
                    value={examTitleDraft}
                    onChangeText={setExamTitleDraft}
                    placeholder="Exam title (e.g., Digital Electronics)"
                    placeholderTextColor={theme.textSoft}
                    style={{ paddingHorizontal: 10, paddingVertical: 6, fontSize: 12.5, fontWeight: '700', color: theme.text }}
                  />
                </NeuRecessed>
                <NeuRecessed theme={theme} radius={12} padding={3}>
                  <TextInput
                    value={examDateDraft}
                    onChangeText={setExamDateDraft}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.textSoft}
                    style={{ paddingHorizontal: 10, paddingVertical: 6, fontSize: 12.5, fontWeight: '700', color: theme.text }}
                  />
                </NeuRecessed>
                <NeuButton
                  size="sm"
                  variant="coral"
                  theme={theme}
                  label="Save Exam"
                  onPress={async () => {
                    const cleanTitle = examTitleDraft.trim();
                    const cleanDate = examDateDraft.trim();
                    if (!cleanTitle) {
                      Alert.alert('Missing title', 'Enter an exam title.');
                      return;
                    }
                    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
                      Alert.alert('Invalid date', 'Use YYYY-MM-DD format.');
                      return;
                    }
                    const newId = await addExamItem({ title: cleanTitle, exam_date: cleanDate });
                    setExamTitleDraft('');
                    setExamFormOpen(false);
                    setExpandedExamId(newId);
                  }}
                />
              </View>
            ) : null}

            {(!exams || exams.length === 0) ? (
              <Text style={{ fontSize: 12, color: theme.textMuted, textAlign: 'center', paddingVertical: 8 }}>
                No exams tracked yet. Add an exam above to track readiness & 1-3-7 revisions.
              </Text>
            ) : (
              exams.map((exam) => {
                const topics = Array.isArray(exam.topics) ? exam.topics : [];
                const doneCount = topics.filter((t) => Number(t.is_completed) === 1).length;
                const readinessPct = topics.length > 0 ? Math.round((doneCount / topics.length) * 100) : 0;
                const targetMs = new Date(`${exam.exam_date}T23:59:59`).getTime();
                const daysLeft = Number.isFinite(targetMs)
                  ? Math.max(0, Math.ceil((targetMs - nowClock.getTime()) / 86400000))
                  : 0;
                const isExpanded = expandedExamId === exam.id || exams.length === 1;
                const draft = topicDrafts[exam.id] || '';
                return (
                  <View
                    key={`exam-${exam.id}`}
                    style={{
                      borderRadius: 16,
                      padding: 12,
                      marginBottom: 8,
                      backgroundColor: theme.trackBg,
                      borderWidth: 1,
                      borderColor: theme.accentBorderRecessed,
                    }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={() => setExpandedExamId((prev) => (prev === exam.id ? null : exam.id))}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                          {exam.title}
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted, marginTop: 1 }}>
                          {daysLeft}d left · {exam.exam_date} · {readinessPct}% Ready ({doneCount}/{topics.length})
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Delete Exam', `Remove "${exam.title}" and all topics?`, [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: () => removeExamItem(exam.id) },
                          ])
                        }
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={16} color={theme.textSoft} />
                      </TouchableOpacity>
                    </TouchableOpacity>

                    <View style={{ height: 7, borderRadius: 999, backgroundColor: theme.surfaceElevated, overflow: 'hidden', marginTop: 8 }}>
                      <View style={{ height: '100%', width: `${readinessPct}%`, borderRadius: 999, backgroundColor: theme.accent }} />
                    </View>

                    {isExpanded ? (
                      <View style={{ marginTop: 10, gap: 6 }}>
                        {topics.map((tp) => {
                          const completed = Number(tp.is_completed) === 1;
                          return (
                            <View key={`tp-${tp.id}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <TouchableOpacity
                                onPress={() => toggleExamTopicItem(tp.id, !completed)}
                                style={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 10,
                                  borderWidth: 1.8,
                                  borderColor: completed ? theme.accent : theme.textSoft,
                                  backgroundColor: completed ? theme.accent : 'transparent',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {completed ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
                              </TouchableOpacity>
                              <Text
                                style={{
                                  flex: 1,
                                  fontSize: 12,
                                  fontWeight: '600',
                                  color: completed ? theme.textMuted : theme.text,
                                  textDecorationLine: completed ? 'line-through' : 'none',
                                }}
                                numberOfLines={1}
                              >
                                {tp.title}
                              </Text>
                              <TouchableOpacity onPress={() => removeExamTopicItem(tp.id)}>
                                <Ionicons name="close-circle-outline" size={16} color={theme.textSoft} />
                              </TouchableOpacity>
                            </View>
                          );
                        })}

                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' }}>
                          <NeuRecessed theme={theme} radius={10} padding={2} style={{ flex: 1 }}>
                            <TextInput
                              value={draft}
                              onChangeText={(txt) => setTopicDrafts((prev) => ({ ...prev, [exam.id]: txt }))}
                              placeholder="Add chapter / topic..."
                              placeholderTextColor={theme.textSoft}
                              style={{ paddingHorizontal: 9, paddingVertical: 5, fontSize: 12, fontWeight: '600', color: theme.text }}
                            />
                          </NeuRecessed>
                          <TouchableOpacity
                            onPress={async () => {
                              const clean = draft.trim();
                              if (!clean) return;
                              await addExamTopicItem(exam.id, clean);
                              setTopicDrafts((prev) => ({ ...prev, [exam.id]: '' }));
                            }}
                            style={{
                              paddingHorizontal: 11,
                              paddingVertical: 7,
                              borderRadius: 10,
                              backgroundColor: theme.accent,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>Add</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </NeuCard>
        </View>

        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => navigation.navigate('Settings')}
          style={styles.alertBadgeWrap}
        >
          <View
            style={[
              styles.alertBadge,
              {
                backgroundColor: theme.surfaceElevated,
                borderTopColor: theme.highlight,
                borderLeftColor: theme.highlight,
                borderBottomColor: theme.shadow,
                borderRightColor: theme.shadow,
              },
            ]}
          >
            <Ionicons
              name={settings.incomplete_alert_on === 'true' ? 'notifications' : 'notifications-off'}
              size={14}
              color={settings.incomplete_alert_on === 'true' ? theme.accent : theme.textSoft}
            />
            <Text style={[styles.alertBadgeText, { color: theme.text }]}>
              Evening Alert: {settings.incomplete_alert_on === 'true' ? eveningAlertLabel : 'Off'}
            </Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {/* Conditionally Mounted Modals (0 Hidden Fiber RAM) */}
      {taskModalVisible ? (
        <TaskFormModal
          visible={taskModalVisible}
          onClose={() => setTaskModalVisible(false)}
          onSave={async (payload, id) => {
            const savedId = await saveTask(payload, id);
            if (payload?.task_type === 'ROUTINE') {
              await scheduleSingleRoutineStartNotification({ ...payload, id: savedId || id }, settings);
            } else {
              await syncDailyRoutineAlerts(tasks, settings);
            }
            return savedId;
          }}
          onDelete={removeTask}
          editingTask={editingTask}
          initialDate={todayStr}
          tracks={tracks}
          defaultLeadMinutes={Number(settings.default_lead_minutes || 120)}
          theme={theme}
        />
      ) : null}

      {focusToolsVisible ? (
        <FocusToolsModal
          visible={focusToolsVisible}
          initialTab={focusToolsTab}
          onClose={() => setFocusToolsVisible(false)}
          theme={theme}
        />
      ) : null}

      {scanSheetVisible ? (
        <ScheduleScanSheet
          visible={scanSheetVisible}
          initialType={scanInitialType}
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
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  brandText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  segmentWrap: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  calendarCard: {
    marginBottom: 18,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  calMonthText: {
    fontSize: 16,
    fontWeight: '800',
  },
  calNavRow: {
    flexDirection: 'row',
    gap: 8,
  },
  calNavBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeaderRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekHeaderCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    alignItems: 'center',
    paddingVertical: 3,
  },
  dayBubble: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: {
    fontSize: 13,
    fontWeight: '600',
  },
  dotRow: {
    flexDirection: 'row',
    gap: 2,
    height: 6,
    marginTop: 1,
    alignItems: 'center',
  },
  tinyDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  taskCard: {
    marginBottom: 12,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  taskTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  metaTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 5,
  },
  trackTag: {
    alignSelf: 'flex-start',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginTop: 5,
  },
  trackTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  windowHint: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 5,
  },
  duePill: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  duePillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  overduePill: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 4,
    marginTop: 6,
  },
  completedToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  alertBadgeWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  alertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#BEC8D8',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  alertBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
