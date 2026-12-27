import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G } from 'react-native-svg';

import DonutChart from '../components/DonutChart';
import LiquidBarChart from '../components/LiquidBarChart';
import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import { useApp } from '../context/AppContext';
import { exportMonthlyCsvTimesheet } from '../services/exportImportService';
import {
  formatDateYYYYMMDD,
  formatHoursMinutes,
  formatTimeHHMM,
  getPeriodBounds,
} from '../services/taskWindowEngine';
import { hexToRgba } from '../theme/tokens';

const PERIODS = ['Day', 'Week', 'Month'];

function CompletionRing({ pct = 0, theme, size = 76 }) {
  const stroke = 9;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = circ * (1 - clamped / 100);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={theme.trackBg} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={theme.accent}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={offset}
            fill="none"
          />
        </G>
      </Svg>
      <Text style={{ position: 'absolute', fontSize: 16, fontWeight: '800', color: theme.text }}>
        {clamped}%
      </Text>
    </View>
  );
}

export default function StatsScreen() {
  const {
    theme,
    tracks,
    trackMap,
    tasks,
    workLogs,
    reflections,
    analytics,
    nowClock,
    removeWorkLog,
    registerTourTarget,
    waterGlasses,
    waterGoalGlasses,
  } = useApp();

  const [period, setPeriod] = useState('Week');
  const [selectedTrackId, setSelectedTrackId] = useState('ALL');
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  const goalTracks = tracks.filter((t) => t.goal_type === 'GOAL');

  const filteredLogs = useMemo(() => {
    const { startTs, endTs } = getPeriodBounds(period, nowClock);
    return workLogs.filter((lg) => {
      if (Number(lg.duration_minutes) <= 0) return false;
      const ts = Number(lg.start_ts);
      if (ts < startTs || ts >= endTs) return false;
      if (selectedTrackId !== 'ALL' && Number(lg.track_id) !== Number(selectedTrackId)) {
        return false;
      }
      return true;
    });
  }, [workLogs, period, selectedTrackId, nowClock]);

  const filteredTotalMin = useMemo(
    () => filteredLogs.reduce((sum, l) => sum + (Number(l.duration_minutes) || 0), 0),
    [filteredLogs]
  );

  const displayedBars = useMemo(() => {
    if (selectedTrackId === 'ALL') return analytics.weeklyBars;
    const goalMin = Math.max(30, analytics.dailyGoalMin);
    const byDate = {};
    workLogs.forEach((lg) => {
      if (Number(lg.track_id) !== Number(selectedTrackId) || Number(lg.duration_minutes) <= 0) {
        return;
      }
      const d = formatDateYYYYMMDD(new Date(Number(lg.start_ts)));
      byDate[d] = (byDate[d] || 0) + (Number(lg.duration_minutes) || 0);
    });
    return analytics.weeklyBars.map((bar) => {
      const mins = byDate[bar.dateStr] || 0;
      return { ...bar, minutes: mins, fillRatio: Math.min(1.15, mins / goalMin) };
    });
  }, [selectedTrackId, analytics.weeklyBars, analytics.dailyGoalMin, workLogs]);

  const selectedTrackObj =
    selectedTrackId === 'ALL' ? null : trackMap[Number(selectedTrackId)];
  const taskStats = analytics.weeklyTaskStats || { total: 0, completed: 0, ratePct: 0 };
  const peak = analytics.peakFocusHour || { label: 'No sessions yet', minutes: 0, hasData: false };
  const consistency = Math.max(0, Math.min(100, Number(analytics.consistencyScore) || 0));

  const reflectionSummary = useMemo(() => {
    const list = Array.isArray(reflections) ? reflections : [];
    const counts = { STRONG: 0, OKAY: 0, DISTRACTED: 0 };
    list.forEach((r) => {
      const m = String(r.mood_rating || '').toUpperCase();
      if (counts[m] !== undefined) counts[m] += 1;
    });
    return { counts, recent: list.slice(0, 5) };
  }, [reflections]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: theme.accent }]}>AMG FOCUS</Text>
            <Text style={[styles.title, { color: theme.text }]}>Analytics & Insights</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={async () => {
                try {
                  await exportMonthlyCsvTimesheet(workLogs, tracks, nowClock.getFullYear(), nowClock.getMonth());
                } catch (err) {
                  Alert.alert('CSV Export Error', err?.message || 'Could not export CSV timesheet.');
                }
              }}
              style={[
                styles.filterPill,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="download-outline" size={13} color={theme.accent} />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>CSV</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => setFilterModalVisible(true)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.accentBorder,
                },
              ]}
            >
              {selectedTrackObj ? (
                <View style={[styles.filterDot, { backgroundColor: selectedTrackObj.color_hex }]} />
              ) : null}
              <Text style={[styles.filterText, { color: theme.text }]} numberOfLines={1}>
                {selectedTrackObj ? selectedTrackObj.name : 'All Tracks'}
              </Text>
              <Ionicons name="caret-down" size={11} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Day / Week / Month Segmented Pill */}
        <NeuRecessed theme={theme} radius={999} padding={4} style={styles.segmentWrap}>
          {PERIODS.map((p) => {
            const active = period === p;
            return (
              <TouchableOpacity
                key={p}
                onPress={() => setPeriod(p)}
                activeOpacity={0.85}
                style={[
                  styles.segmentBtn,
                  active && {
                    backgroundColor: theme.accent,
                    elevation: 4,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? '#FFFFFF' : theme.textMuted },
                  ]}
                >
                  {p}
                </Text>
              </TouchableOpacity>
            );
          })}
        </NeuRecessed>

        {/* Insight Cards Row: Task Completion Ring + Peak Focus Hour */}
        <View style={styles.insightsRow}>
          <NeuCard theme={theme} radius={22} padding={14} style={{ flex: 1 }}>
            <Text style={[styles.insightEyebrow, { color: theme.textMuted }]}>
              TASK COMPLETION
            </Text>
            <View style={{ alignItems: 'center', marginVertical: 8 }}>
              <CompletionRing pct={taskStats.ratePct} theme={theme} size={78} />
            </View>
            <Text style={[styles.insightFoot, { color: theme.textMuted }]}>
              {taskStats.completed} / {taskStats.total} tasks this week
            </Text>
          </NeuCard>

          <NeuCard theme={theme} radius={22} padding={14} style={{ flex: 1, justifyContent: 'space-between' }}>
            <View>
              <Text style={[styles.insightEyebrow, { color: theme.textMuted }]}>
                PEAK FOCUS HOUR
              </Text>
              <View style={[styles.peakIconCircle, { backgroundColor: theme.accentSoft }]}>
                <Ionicons name="sunny-outline" size={20} color={theme.accent} />
              </View>
            </View>
            <View>
              <Text style={[styles.peakLabel, { color: theme.text }]}>
                {peak.label}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                {peak.hasData
                  ? `${formatHoursMinutes(peak.minutes)} focused peak`
                  : 'Complete sessions to unlock'}
              </Text>
            </View>
          </NeuCard>
        </View>

        {/* Consistency Score & Active Streak */}
        <NeuCard theme={theme} radius={22} padding={16} style={{ marginBottom: 14 }}>
          <View style={styles.consistencyHead}>
            <View>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Consistency Score & Streak
              </Text>
              <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>
                Built from active days, streak continuity & task rate
              </Text>
            </View>
            <View style={[styles.streakPill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.accent }}>
                🔥 {analytics.streakDays}d
              </Text>
            </View>
          </View>

          <View style={styles.scoreRow}>
            <Text style={{ fontSize: 28, fontWeight: '800', color: theme.text }}>
              {consistency}
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textMuted }}> / 100</Text>
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.accent }}>
              Daily Avg {analytics.dailyAverageHM}
            </Text>
          </View>
          <NeuRecessed theme={theme} radius={999} padding={0} style={{ height: 10 }}>
            <View
              style={{
                height: '100%',
                width: `${Math.max(4, consistency)}%`,
                backgroundColor: theme.accent,
                borderRadius: 999,
              }}
            />
          </NeuRecessed>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#0EA5E9' }}>
              💧 Today Hydration: {waterGlasses}/{waterGoalGlasses} glasses
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
              ⚡ Deep Tasks: {tasks.filter((t) => t.cognitive_load !== 'LIGHT' && Number(t.is_completed) === 0).length} active
            </Text>
          </View>
        </NeuCard>

        {/* Weekly Time Spent Breakdown (Donut) */}
        {/* 10-Second Night Reflections Summary */}
        <NeuCard theme={theme} radius={22} padding={16} style={{ marginBottom: 14 }}>
          <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 4 }]}>
            10-Second Night Reflections
          </Text>
          <Text style={{ fontSize: 11.5, color: theme.textMuted, marginBottom: 10 }}>
            End-of-day self check-ins from your 9:30 PM alert & Home dashboard
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: reflectionSummary.recent.length > 0 ? 10 : 0 }}>
            {[
              { key: 'STRONG', emoji: '🔥', label: 'Strong', color: '#10B981' },
              { key: 'OKAY', emoji: '🙂', label: 'Okay', color: '#F59E0B' },
              { key: 'DISTRACTED', emoji: '😴', label: 'Distracted', color: '#EF4444' },
            ].map((item) => (
              <View
                key={item.key}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 10,
                  borderRadius: 14,
                  backgroundColor: theme.trackBg,
                  borderWidth: 1,
                  borderColor: hexToRgba(item.color, 0.35),
                }}
              >
                <Text style={{ fontSize: 16 }}>{item.emoji}</Text>
                <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text, marginTop: 2 }}>
                  {reflectionSummary.counts[item.key]}
                </Text>
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
          {reflectionSummary.recent.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {reflectionSummary.recent.map((entry) => {
                const m = String(entry.mood_rating || '').toUpperCase();
                const emoji = m === 'STRONG' ? '🔥' : m === 'OKAY' ? '🙂' : '😴';
                return (
                  <View
                    key={`ref-${entry.reflection_date || entry.id}`}
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: theme.surfaceElevated,
                      borderWidth: 1,
                      borderColor: theme.border,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.text }}>
                      {emoji} {entry.reflection_date}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </NeuCard>

        <NeuCard theme={theme} radius={24} padding={16} style={{ marginBottom: 14 }}>
          <View style={styles.chartHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Weekly Time Spent</Text>
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textMuted }}>
              {analytics.totalWeeklyHM} total
            </Text>
          </View>
          <View style={styles.splitRow}>
            <DonutChart
              segments={analytics.weeklySplit}
              size={112}
              strokeWidth={14}
              centerValue={`${analytics.totalWeeklyHoursFormatted}h`}
              centerLabel="Spent"
              theme={theme}
            />
            <View style={styles.legendCol}>
              {analytics.weeklySplit.length === 0 ? (
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  No track hours logged yet this week.
                </Text>
              ) : (
                analytics.weeklySplit.slice(0, 5).map((item) => (
                  <View key={item.key} style={styles.legendRow}>
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text numberOfLines={1} style={[styles.legendName, { color: theme.text }]}>
                      {item.shortName}
                    </Text>
                    <Text style={[styles.legendPct, { color: theme.text }]}>
                      {item.percentage}%
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        </NeuCard>

        {/* Liquid Focus Bar Chart */}
        <View ref={(el) => registerTourTarget('stats_chart', el)} collapsable={false} style={{ marginBottom: 16 }}>
          <NeuCard theme={theme} radius={24} padding={18}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={[styles.cardTitle, { color: theme.text }]}>Focus Liquid Bars</Text>
                <Text style={[styles.periodTotal, { color: theme.text }]}>
                  {formatHoursMinutes(filteredTotalMin)}{' '}
                  <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '600' }}>
                    in {period.toLowerCase()}
                  </Text>
                </Text>
              </View>
              <Text style={[styles.goalHint, { color: theme.textMuted }]}>
                Goal {Math.round(analytics.dailyGoalMin / 60)}h/d
              </Text>
            </View>
            <LiquidBarChart data={displayedBars} height={150} goalRatio={0.76} theme={theme} />
          </NeuCard>
        </View>

        {/* Work Log History (read + delete) */}
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Recent Sessions ({filteredLogs.length})
        </Text>

        {filteredLogs.length === 0 ? (
          <NeuCard theme={theme} radius={18} padding={20}>
            <Text style={{ textAlign: 'center', fontSize: 13, color: theme.textMuted }}>
              No completed sessions in this {period.toLowerCase()} filter.
            </Text>
          </NeuCard>
        ) : (
          filteredLogs.map((log) => {
            const tr = trackMap[Number(log.track_id)];
            const color = tr?.color_hex || theme.accent;
            const d = new Date(Number(log.start_ts));
            return (
              <NeuCard key={log.id} theme={theme} radius={18} padding={14} style={{ marginBottom: 10 }}>
                <View style={styles.logRow}>
                  <View style={[styles.logDot, { backgroundColor: color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.logTrackName, { color: theme.text }]} numberOfLines={1}>
                      {tr?.name || 'Track'}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>
                      {formatDateYYYYMMDD(d)} · {formatTimeHHMM(d)}
                      {log.note ? ` · ${log.note}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.logDur, { color }]}>
                    {formatHoursMinutes(log.duration_minutes)}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert('Delete Session', 'Remove this session record?', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => removeWorkLog(log.id) },
                      ])
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="trash-outline" size={16} color={theme.textSoft} />
                  </TouchableOpacity>
                </View>
              </NeuCard>
            );
          })
        )}
      </ScrollView>

      {/* Conditionally Mounted Track Filter Modal */}
      {filterModalVisible ? (
      <Modal
        visible={filterModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setFilterModalVisible(false)}
          style={[styles.modalOverlay, { backgroundColor: theme.modalBackdrop }]}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.highlight },
            ]}
          >
            <Text style={[styles.modalTitle, { color: theme.text }]}>Filter by Track</Text>
            <TouchableOpacity
              onPress={() => {
                setSelectedTrackId('ALL');
                setFilterModalVisible(false);
              }}
              style={[
                styles.filterOption,
                {
                  backgroundColor: selectedTrackId === 'ALL' ? theme.accentSoft : theme.trackBg,
                  borderColor: selectedTrackId === 'ALL' ? theme.accent : 'transparent',
                },
              ]}
            >
              <Text style={{ fontWeight: '700', color: theme.text }}>All Tracks</Text>
              {selectedTrackId === 'ALL' ? (
                <Ionicons name="checkmark-circle" size={19} color={theme.accent} />
              ) : null}
            </TouchableOpacity>
            {goalTracks.map((tr) => {
              const active = Number(selectedTrackId) === Number(tr.id);
              return (
                <TouchableOpacity
                  key={tr.id}
                  onPress={() => {
                    setSelectedTrackId(tr.id);
                    setFilterModalVisible(false);
                  }}
                  style={[
                    styles.filterOption,
                    {
                      backgroundColor: active ? hexToRgba(tr.color_hex, 0.16) : theme.trackBg,
                      borderColor: active ? tr.color_hex : 'transparent',
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.filterDot, { backgroundColor: tr.color_hex }]} />
                    <Text style={{ fontWeight: '700', color: theme.text }}>{tr.name}</Text>
                  </View>
                  {active ? (
                    <Ionicons name="checkmark-circle" size={19} color={tr.color_hex} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 28 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 8,
  },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  title: { fontSize: 23, fontWeight: '800', letterSpacing: -0.4 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 145,
  },
  filterDot: { width: 8, height: 8, borderRadius: 4 },
  filterText: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  segmentWrap: { flexDirection: 'row', marginBottom: 14 },
  segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segmentText: { fontSize: 12.5, fontWeight: '700' },
  insightsRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  insightEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  insightFoot: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  peakIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  peakLabel: { fontSize: 15, fontWeight: '800', lineHeight: 20 },
  consistencyHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  streakPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 8,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 6 },
  legendCol: { flex: 1, gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 9, height: 9, borderRadius: 4.5 },
  legendName: { flex: 1, fontSize: 12.5, fontWeight: '600' },
  legendPct: { fontSize: 12.5, fontWeight: '800' },
  periodTotal: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  goalHint: { fontSize: 11.5, fontWeight: '600', marginTop: 20 },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logDot: { width: 10, height: 10, borderRadius: 5 },
  logTrackName: { fontSize: 13.5, fontWeight: '700', flexShrink: 1 },
  logDur: { fontSize: 13, fontWeight: '800' },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 360, borderRadius: 24, padding: 20, borderWidth: 1.5, gap: 8 },
  modalTitle: { fontSize: 17, fontWeight: '800', marginBottom: 4 },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
});
