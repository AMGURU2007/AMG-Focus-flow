import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, G } from 'react-native-svg';

import CompanionMascot from './CompanionMascot';
import NeuButton from './NeuButton';
import NeuCard from './NeuCard';
import NeuRecessed from './NeuRecessed';
import NeuToggle from './NeuToggle';
import { useApp } from '../context/AppContext';
import { fireFocusSprintChimeNotification } from '../services/notificationService';

const POMODORO_PRESETS = [
  { id: '25_5', label: '25 / 5 Pomodoro', workMin: 25, breakMin: 5, subtitle: 'Classic 25m sprint + 5m recovery' },
  { id: '50_10', label: '50 / 10 Deep Study', workMin: 50, breakMin: 10, subtitle: 'Exam prep 50m block + 10m break' },
];

const BOX_PHASES = [
  { key: 'inhale', label: 'Inhale', hint: 'Breathe in slowly through nose', targetScale: 1.38 },
  { key: 'hold_in', label: 'Hold', hint: 'Hold gently — stay relaxed', targetScale: 1.38 },
  { key: 'exhale', label: 'Exhale', hint: 'Release breath smoothly', targetScale: 0.86 },
  { key: 'hold_out', label: 'Hold', hint: 'Rest steady before next breath', targetScale: 0.86 },
];

const POSE_BELL_INTERVALS = [
  { min: 0, label: 'Off' },
  { min: 1, label: 'Every 1m' },
  { min: 2, label: 'Every 2m' },
  { min: 5, label: 'Every 5m' },
];

function formatMMSS(totalSec = 0) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function playGentleCue(kind = 'phase') {
  try {
    if (kind === 'bell') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Vibration.vibrate([0, 90, 80, 120]);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
  } catch {
    // ignore on unsupported devices
  }
}

export default function FocusToolsModal({ visible, initialTab = 'pomodoro', onClose, theme }) {
  const {
    tracks,
    currentTimerTrack,
    logManualWork,
    saveTrack,
    strictFocusLockActive,
    setStrictFocusLock,
    triggerCelebration,
    waterGlasses,
    waterGoalGlasses,
    addWaterGlass,
    companionId,
  } = useApp();

  const [tab, setTab] = useState(initialTab);
  const [recallNoteDraft, setRecallNoteDraft] = useState('');

  // Pomodoro state
  const [presetId, setPresetId] = useState('25_5');
  const activePreset = POMODORO_PRESETS.find((p) => p.id === presetId) || POMODORO_PRESETS[0];
  const [isBreakPhase, setIsBreakPhase] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(activePreset.workMin * 60);
  const [sprintRunning, setSprintRunning] = useState(false);
  const [strictLockWanted, setStrictLockWanted] = useState(true);
  const sprintElapsedWorkSecRef = useRef(0);

  // Yoga / Box Breathing + Pose Bell state
  const [breathingActive, setBreathingActive] = useState(false);
  const [boxPhaseIdx, setBoxPhaseIdx] = useState(0);
  const [boxPhaseSecLeft, setBoxPhaseSecLeft] = useState(4);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [poseBellMin, setPoseBellMin] = useState(1);
  const [yogaElapsedSec, setYogaElapsedSec] = useState(0);
  const breathScale = useRef(new Animated.Value(0.88)).current;

  useEffect(() => {
    if (visible && initialTab) {
      setTab(initialTab);
    }
  }, [visible, initialTab]);

  const ensureTargetTrackId = async (fallbackName = 'Deep Focus') => {
    if (currentTimerTrack?.id) return currentTimerTrack.id;
    if (tracks[0]?.id) return tracks[0].id;
    return saveTrack({
      name: fallbackName,
      color_hex: theme.accent || '#FF5A36',
      icon_name: 'sparkles-outline',
      goal_type: 'GOAL',
      target_minutes: 600,
      period: 'WEEKLY',
    });
  };

  const selectPomodoroPreset = (nextId) => {
    const found = POMODORO_PRESETS.find((p) => p.id === nextId) || POMODORO_PRESETS[0];
    setSprintRunning(false);
    setPresetId(found.id);
    setIsBreakPhase(false);
    setSecondsLeft(found.workMin * 60);
    sprintElapsedWorkSecRef.current = 0;
    if (strictFocusLockActive) {
      setStrictFocusLock(false).catch(() => {});
    }
  };

  useEffect(() => {
    const anyActive = (sprintRunning && !isBreakPhase) || breathingActive;
    if (anyActive && strictLockWanted) {
      setStrictFocusLock(true).catch(() => {});
    } else if (!anyActive && strictFocusLockActive) {
      setStrictFocusLock(false).catch(() => {});
    }
  }, [sprintRunning, isBreakPhase, breathingActive, strictLockWanted]);

  useEffect(() => {
    if (!sprintRunning) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (!isBreakPhase) {
          sprintElapsedWorkSecRef.current += 1;
        }
        if (prev > 1) return prev - 1;

        playGentleCue('bell');
        if (!isBreakPhase) {
          const minsToLog = activePreset.workMin;
          sprintElapsedWorkSecRef.current = 0;
          ensureTargetTrackId('Exam Study')
            .then((tid) =>
              logManualWork({
                track_id: tid,
                duration_minutes: minsToLog,
                note: `${activePreset.label} Sprint`,
              })
            )
            .catch(() => {});
          fireFocusSprintChimeNotification({
            title: `🎉 ${activePreset.workMin}m Focus Sprint Logged!`,
            body: `Take a ${activePreset.breakMin}-minute recovery break & drink water.`,
          });
          triggerCelebration?.({
            title: `${activePreset.workMin}m Logged!`,
            subtitle: `Break time (${activePreset.breakMin}m) · Drink water`,
            mode: 'micro',
          });
          setIsBreakPhase(true);
          return activePreset.breakMin * 60;
        }

        fireFocusSprintChimeNotification({
          title: '⚡ Break Complete — Back in Flow!',
          body: `Starting next ${activePreset.workMin}-minute focus sprint.`,
        });
        setIsBreakPhase(false);
        return activePreset.workMin * 60;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sprintRunning, isBreakPhase, activePreset]);

  const handleFinishAndLogPartial = async () => {
    const mins = Math.max(1, Math.round(sprintElapsedWorkSecRef.current / 60));
    setSprintRunning(false);
    sprintElapsedWorkSecRef.current = 0;
    setIsBreakPhase(false);
    setSecondsLeft(activePreset.workMin * 60);
    if (strictFocusLockActive) {
      await setStrictFocusLock(false).catch(() => {});
    }
    const tid = await ensureTargetTrackId('Exam Study');
    const cleanRecall = recallNoteDraft.trim();
    await logManualWork({
      track_id: tid,
      duration_minutes: mins,
      note: cleanRecall ? `${activePreset.label}: ${cleanRecall}` : `${activePreset.label} Session`,
    });
    setRecallNoteDraft('');
    triggerCelebration?.({
      title: `${mins}m Focus Logged!`,
      subtitle: cleanRecall ? 'Feynman recall saved to journal' : 'Saved to your offline work logs',
      mode: 'micro',
    });
  };

  useEffect(() => {
    if (!breathingActive) {
      breathScale.stopAnimation();
      Animated.timing(breathScale, {
        toValue: 0.88,
        duration: 240,
        useNativeDriver: true,
      }).start();
      return undefined;
    }

    const animatePhase = (idx) => {
      const ph = BOX_PHASES[idx] || BOX_PHASES[0];
      Animated.timing(breathScale, {
        toValue: ph.targetScale,
        duration: 3900,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }).start();
    };

    animatePhase(boxPhaseIdx);

    const id = setInterval(() => {
      setYogaElapsedSec((prevElapsed) => {
        const nextElapsed = prevElapsed + 1;
        if (poseBellMin > 0 && nextElapsed > 0 && nextElapsed % (poseBellMin * 60) === 0) {
          playGentleCue('bell');
          fireFocusSprintChimeNotification({
            title: '🧘 Yoga Pose Interval Bell',
            body: `${Math.round(nextElapsed / 60)} min elapsed — transition smoothly to your next pose.`,
          });
        }
        return nextElapsed;
      });

      setBoxPhaseSecLeft((prevSec) => {
        if (prevSec > 1) return prevSec - 1;
        setBoxPhaseIdx((prevIdx) => {
          const nextIdx = (prevIdx + 1) % 4;
          if (nextIdx === 0) setCompletedCycles((c) => c + 1);
          playGentleCue('phase');
          animatePhase(nextIdx);
          return nextIdx;
        });
        return 4;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [breathingActive, poseBellMin]);

  const handleStopAndLogYoga = async () => {
    const elapsedMin = Math.floor(yogaElapsedSec / 60);
    setBreathingActive(false);
    if (strictFocusLockActive) {
      await setStrictFocusLock(false).catch(() => {});
    }
    if (elapsedMin >= 1) {
      const tid = await ensureTargetTrackId('Yoga & Mindfulness');
      await logManualWork({
        track_id: tid,
        duration_minutes: elapsedMin,
        note: `Yoga & Box Breathing (${completedCycles} cycles)`,
      });
      triggerCelebration?.({
        title: `🧘 ${elapsedMin}m Yoga Logged!`,
        subtitle: 'Calm mind, sharper focus',
        mode: 'micro',
      });
    }
    setYogaElapsedSec(0);
    setBoxPhaseIdx(0);
    setBoxPhaseSecLeft(4);
  };

  const handleModalClose = () => {
    if (!sprintRunning && !breathingActive && strictFocusLockActive) {
      setStrictFocusLock(false).catch(() => {});
    }
    onClose?.();
  };

  const totalPhaseSec = (isBreakPhase ? activePreset.breakMin : activePreset.workMin) * 60;
  const ringRatio = totalPhaseSec > 0 ? 1 - secondsLeft / totalPhaseSec : 0;
  const ringSize = 164;
  const ringStroke = 10;
  const r = (ringSize - ringStroke) / 2;
  const circ = 2 * Math.PI * r;
  const currentBoxPhase = BOX_PHASES[boxPhaseIdx] || BOX_PHASES[0];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleModalClose}>
      <View style={[styles.backdrop, { backgroundColor: theme.modalBackdrop }]}>
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.accentBorder }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View>
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.accent, letterSpacing: 0.8 }}>
                DEEP FOCUS & MINDFULNESS
              </Text>
              <Text style={{ fontSize: 19, fontWeight: '800', color: theme.text }}>
                Pomodoro & Yoga Studio
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleModalClose}
              style={[styles.closeBtn, { backgroundColor: theme.trackBg }]}
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>

          <NeuRecessed theme={theme} radius={999} padding={4} style={{ flexDirection: 'row', marginBottom: 12 }}>
            {[
              { id: 'pomodoro', label: 'Pomodoro Sprints', icon: 'timer-outline' },
              { id: 'yoga', label: 'Yoga & 4-4-4-4 Breath', icon: 'leaf-outline' },
            ].map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[styles.tabBtn, active && { backgroundColor: theme.accent }]}
                >
                  <Ionicons name={t.icon} size={14} color={active ? '#FFFFFF' : theme.textMuted} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.textMuted }}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </NeuRecessed>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 18 }}>
            <NeuCard theme={theme} radius={16} padding={12} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons
                      name="shield-checkmark"
                      size={15}
                      color={strictFocusLockActive ? '#10B981' : theme.accent}
                    />
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                      Strict Focus Lock {strictFocusLockActive ? '· ACTIVE' : ''}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 2 }}>
                    Tightens watched distraction apps to 1-min instant nudge while session runs, then auto-restores.
                  </Text>
                </View>
                <NeuToggle
                  value={strictLockWanted}
                  onValueChange={() => setStrictLockWanted((v) => !v)}
                  theme={theme}
                  width={48}
                  height={26}
                />
              </View>
            </NeuCard>

            {tab === 'pomodoro' ? (
              <>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  {POMODORO_PRESETS.map((p) => {
                    const sel = presetId === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        onPress={() => selectPomodoroPreset(p.id)}
                        style={[
                          styles.presetCard,
                          {
                            backgroundColor: sel ? theme.accentSoft : theme.trackBg,
                            borderColor: sel ? theme.accent : theme.accentBorderRecessed,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: sel ? theme.accent : theme.text }}>
                          {p.label}
                        </Text>
                        <Text style={{ fontSize: 10, color: theme.textMuted, marginTop: 2 }}>
                          {p.subtitle}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <NeuCard theme={theme} radius={22} padding={16} style={{ alignItems: 'center', marginBottom: 12 }}>
                  <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
                    <Svg width={ringSize} height={ringSize}>
                      <G rotation="-90" origin={`${ringSize / 2}, ${ringSize / 2}`}>
                        <Circle
                          cx={ringSize / 2}
                          cy={ringSize / 2}
                          r={r}
                          stroke={theme.trackBg}
                          strokeWidth={ringStroke}
                          fill="none"
                        />
                        <Circle
                          cx={ringSize / 2}
                          cy={ringSize / 2}
                          r={r}
                          stroke={isBreakPhase ? '#10B981' : theme.accent}
                          strokeWidth={ringStroke}
                          strokeLinecap="round"
                          strokeDasharray={`${circ} ${circ}`}
                          strokeDashoffset={circ * (1 - Math.max(0.03, Math.min(1, ringRatio)))}
                          fill="none"
                        />
                      </G>
                    </Svg>
                    <View style={{ position: 'absolute', alignItems: 'center' }}>
                      <CompanionMascot
                        companionId={companionId}
                        state={isBreakPhase ? 'break' : sprintRunning ? 'focus' : 'idle'}
                        accent={isBreakPhase ? '#10B981' : theme.accent}
                        size={40}
                      />
                      <Text
                        style={{
                          fontSize: 9.5,
                          fontWeight: '800',
                          color: isBreakPhase ? '#10B981' : theme.accent,
                          textTransform: 'uppercase',
                          marginTop: 1,
                        }}
                      >
                        {isBreakPhase ? 'Break' : 'Focus'}
                      </Text>
                      <Text style={{ fontSize: 24, fontWeight: '800', color: theme.text }}>
                        {formatMMSS(secondsLeft)}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, width: '100%' }}>
                    <NeuButton
                      label={sprintRunning ? 'Pause Sprint' : 'Start Sprint'}
                      variant="coral"
                      size="sm"
                      theme={theme}
                      onPress={() => {
                        playGentleCue('phase');
                        setSprintRunning((rState) => !rState);
                      }}
                      style={{ flex: 1.2 }}
                    />
                    {sprintElapsedWorkSecRef.current >= 60 ? (
                      <NeuButton
                        label="Finish & Log"
                        size="sm"
                        theme={theme}
                        onPress={handleFinishAndLogPartial}
                        style={{ flex: 1 }}
                      />
                    ) : (
                      <NeuButton
                        label="Reset"
                        size="sm"
                        theme={theme}
                        onPress={() => selectPomodoroPreset(presetId)}
                        style={{ flex: 0.8 }}
                      />
                    )}
                  </View>
                </NeuCard>

                <NeuCard theme={theme} radius={18} padding={12} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#0EA5E9' }}>
                        💧 Brain Hydration ({waterGlasses}/{waterGoalGlasses} glasses)
                      </Text>
                      <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 1 }}>
                        {isBreakPhase
                          ? 'Break active! Drink water & look 20 ft away for 20s.'
                          : 'Stay hydrated — sharper working memory.'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => addWaterGlass(1)}
                      style={{
                        backgroundColor: '#0EA5E9',
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: 999,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>+1 💧 Glass</Text>
                    </TouchableOpacity>
                  </View>

                  <NeuRecessed theme={theme} radius={11} padding={3}>
                    <TextInput
                      value={recallNoteDraft}
                      onChangeText={setRecallNoteDraft}
                      placeholder="🧠 1-Line Feynman Recall: Key concept mastered in this sprint..."
                      placeholderTextColor={theme.textSoft}
                      style={{ paddingHorizontal: 10, paddingVertical: 6, fontSize: 11.5, fontWeight: '600', color: theme.text }}
                    />
                  </NeuRecessed>
                </NeuCard>
              </>
            ) : (
              <NeuCard theme={theme} radius={22} padding={16} style={{ alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#10B981', letterSpacing: 0.6 }}>
                  BOX BREATHING PACER (4 - 4 - 4 - 4)
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                  Gentle haptic vibration cues on every phase — works with eyes closed
                </Text>

                <View style={{ height: 176, alignItems: 'center', justifyContent: 'center', marginVertical: 6 }}>
                  <Animated.View
                    style={{
                      width: 118,
                      height: 118,
                      borderRadius: 59,
                      backgroundColor: 'rgba(16, 185, 129, 0.18)',
                      borderWidth: 2.5,
                      borderColor: '#10B981',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transform: [{ scale: breathScale }],
                    }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>
                      {breathingActive ? currentBoxPhase.label : 'Ready'}
                    </Text>
                    <Text style={{ fontSize: 22, fontWeight: '800', color: '#10B981', marginTop: 1 }}>
                      {breathingActive ? `${boxPhaseSecLeft}s` : '4-4-4-4'}
                    </Text>
                  </Animated.View>
                </View>

                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginBottom: 10 }}>
                  {breathingActive
                    ? `${currentBoxPhase.hint} · ${formatMMSS(yogaElapsedSec)} · ${completedCycles} cycles`
                    : 'Tap Start to begin guided 4s Inhale · 4s Hold · 4s Exhale · 4s Hold'}
                </Text>

                <View style={{ width: '100%', marginBottom: 12 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.textMuted, marginBottom: 6 }}>
                    INTERVAL POSE BELL (SOFT CHIME & VIBRATION)
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {POSE_BELL_INTERVALS.map((iv) => {
                      const sel = poseBellMin === iv.min;
                      return (
                        <TouchableOpacity
                          key={iv.min}
                          onPress={() => setPoseBellMin(iv.min)}
                          style={{
                            flex: 1,
                            paddingVertical: 7,
                            borderRadius: 10,
                            alignItems: 'center',
                            backgroundColor: sel ? '#10B981' : theme.trackBg,
                          }}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                            {iv.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
                  <NeuButton
                    label={breathingActive ? 'Pause Session' : 'Start Yoga & Breath'}
                    variant="coral"
                    size="sm"
                    theme={theme}
                    onPress={() => {
                      playGentleCue('phase');
                      setBreathingActive((b) => !b);
                    }}
                    style={{ flex: 1.2 }}
                  />
                  {yogaElapsedSec > 0 ? (
                    <NeuButton
                      label="End & Log"
                      size="sm"
                      theme={theme}
                      onPress={handleStopAndLogYoga}
                      style={{ flex: 0.9 }}
                    />
                  ) : null}
                </View>
              </NeuCard>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#94A3B8',
    opacity: 0.45,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 999,
  },
  presetCard: {
    flex: 1,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
});
