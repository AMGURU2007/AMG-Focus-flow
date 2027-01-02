/**
 * AssistantScreen — Offline AI & Voice Companion Portal (hidden route, unmountOnBlur).
 * Tier 1: local AppContext queries + processVoiceTranscript() (<5 ms, zero network).
 * Tier 2: optional LiteRT-LM Gemma pack (getInstalledAiPack / loadInstalledAiPack).
 * Safety Gate: every SQLite write requires tapping Save on a Confirm Card.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import NeuCard from '../components/NeuCard';
import { useApp } from '../context/AppContext';
import {
  getInstalledAiPack,
  loadInstalledAiPack,
  unloadAiPack,
} from '../features/aiPack/aiPackManager';
import { extractStrictJson } from '../features/aiPack/plannerPrompts';
import ScheduleScanSheet from '../features/scheduleImport/ScheduleScanSheet';
import { processVoiceTranscript } from '../features/voice/intentParser';
import {
  createVoiceSessionController,
  isNativeSpeechAvailable,
  requestSpeechPermissions,
} from '../services/voiceEngine';
import { refreshAllPinnedWidgetsFromDb } from '../widget/widgetBridge';

let litertNative = null;
try {
  litertNative = require('../../modules/litert-lm');
} catch {
  litertNative = null;
}

function formatYMD(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function tomorrowYMD(baseDate = new Date()) {
  const d = new Date(baseDate.getTime() + 86400000);
  return formatYMD(d);
}

const SUGGESTION_CHIPS = [
  { id: 'due_tomorrow', label: 'Due tomorrow?', icon: 'calendar-outline' },
  { id: 'plan_exam', label: 'Plan exam week', icon: 'school-outline' },
  { id: 'scan_timetable', label: 'Scan timetable', icon: 'camera-outline' },
];

export default function AssistantScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const {
    theme,
    settings,
    tracks,
    tasks,
    reminders,
    exams,
    todayStr,
    nowClock,
    saveTask,
    addReminderItem,
    addVoiceNotePage,
  } = useApp();

  const [installedPack, setInstalledPack] = useState(null);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [scanSheetVisible, setScanSheetVisible] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editDraftTitle, setEditDraftTitle] = useState('');
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi ${settings.user_name || 'Friend'}! Ask what's due, speak a task or reminder, or scan a timetable — 100% offline.`,
    },
  ]);

  const scrollRef = useRef(null);
  const [voiceCtrl] = useState(() => createVoiceSessionController());
  const autoListenConsumedRef = useRef(false);

  const defaultTrackId = useMemo(() => tracks?.[0]?.id || null, [tracks]);

  useEffect(() => {
    let active = true;
    getInstalledAiPack()
      .then((pack) => {
        if (active) setInstalledPack(pack || null);
      })
      .catch(() => {
        if (active) setInstalledPack(null);
      });
    return () => {
      active = false;
      voiceCtrl.stop().catch(() => {});
    };
  }, [voiceCtrl]);

  const appendMessage = useCallback((msg) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...msg }]);
    setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 80);
  }, []);

  const answerLocalQuery = useCallback(
    (lower) => {
      if (/\bdue\s+tomorrow\b|\btomorrow\b/.test(lower) && /\b(what|due|tasks|reminders|exams|schedule)\b/.test(lower)) {
        const tmrw = tomorrowYMD(nowClock || new Date());
        const tmrwTasks = (tasks || []).filter((t) => !t.is_completed && t.due_date === tmrw);
        const tmrwRems = (reminders || []).filter((r) => !r.is_done && r.remind_date === tmrw);
        const tmrwExams = (exams || []).filter((e) => e.exam_date === tmrw);
        if (tmrwTasks.length === 0 && tmrwRems.length === 0 && tmrwExams.length === 0) {
          return `Nothing is scheduled for tomorrow (${tmrw}). You have a clear runway!`;
        }
        const lines = [];
        tmrwExams.forEach((e) => lines.push(`🎓 Exam: ${e.title}`));
        tmrwTasks.forEach((t) => lines.push(`• Task: ${t.title}${t.due_time ? ` (${t.due_time})` : ''}`));
        tmrwRems.forEach((r) => lines.push(`⏰ Reminder: ${r.title}${r.remind_time ? ` (${r.remind_time})` : ''}`));
        return `Items due tomorrow (${tmrw}):\n${lines.join('\n')}`;
      }

      if (/\bplan\s+exam\b|\bexam\s+week\b|\bexams?\b/.test(lower) && /\b(plan|upcoming|when|show|list)\b/.test(lower)) {
        if (!exams || exams.length === 0) {
          return 'No exams added yet. Tap "Scan timetable" below to import an exam sheet or add one in Tasks.';
        }
        const nextExam = exams[0];
        return {
          text: `Upcoming exam: ${nextExam.title} (${nextExam.exam_date}). Want me to add a focused 2-hour revision block for today?`,
          proposal: {
            intent: 'Task',
            title: `Revise ${nextExam.title} (Exam Prep)`,
            dueDate: todayStr,
            dueTime: '18:00',
            status: 'pending',
          },
        };
      }

      if (/\b(today|due\s+today|my\s+tasks)\b/.test(lower) && /\b(what|show|list|due)\b/.test(lower)) {
        const dueToday = (tasks || []).filter((t) => !t.is_completed && (!t.due_date || t.due_date === todayStr));
        if (dueToday.length === 0) return 'All tasks for today are cleared!';
        return `Today's pending tasks (${dueToday.length}):\n${dueToday
          .slice(0, 6)
          .map((t) => `• ${t.title}${t.due_time ? ` (${t.due_time})` : ''}`)
          .join('\n')}`;
      }

      return null;
    },
    [tasks, reminders, exams, todayStr, nowClock]
  );

  const handleSend = useCallback(
    async (rawInput) => {
      const text = String(rawInput || '').trim();
      if (!text) return;
      setInputText('');
      appendMessage({ role: 'user', text });

      const lower = text.toLowerCase();
      if (/\bscan\s+timetable\b|\bupload\s+schedule\b/.test(lower)) {
        appendMessage({ role: 'assistant', text: 'Opening the Schedule Import sheet for Camera, Gallery, or PDF.' });
        setScanSheetVisible(true);
        return;
      }

      const localHit = answerLocalQuery(lower);
      if (localHit) {
        if (typeof localHit === 'string') {
          appendMessage({ role: 'assistant', text: localHit });
        } else {
          appendMessage({ role: 'assistant', text: localHit.text, proposal: localHit.proposal });
        }
        return;
      }

      // Tier 1 Voice Cleaner & Intent Classification (<5 ms)
      const parsed = processVoiceTranscript(text);
      const isComplexQuestion =
        text.endsWith('?') || text.split(/\s+/).length >= 14;

      if (installedPack && isComplexQuestion && typeof litertNative?.generate === 'function') {
        setThinking(true);
        try {
          await loadInstalledAiPack(true);
          const prompt = `You are AMG Focus Flow offline assistant. Today is ${todayStr}. Respond briefly in JSON: {"reply":"...","action":{"intent":"Task|Action Item|Voice Note|Reminder|None","title":"...","dueDate":"YYYY-MM-DD","dueTime":"HH:MM"}}. User: ${parsed.cleaned}`;
          const res = await litertNative.generate({ prompt, maxTokens: 280 });
          const obj = extractStrictJson(res?.text || '');
          const act = obj?.action && obj.action.intent && obj.action.intent !== 'None' ? obj.action : null;
          appendMessage({
            role: 'assistant',
            text: obj?.reply || `Classified as ${parsed.intent}: "${parsed.cleaned}"`,
            proposal: act
              ? {
                  intent: act.intent,
                  title: act.title || parsed.cleaned,
                  dueDate: act.dueDate || parsed.dueDate || todayStr,
                  dueTime: act.dueTime || parsed.dueTime || '',
                  status: 'pending',
                }
              : undefined,
          });
          return;
        } catch {
          // Graceful fallback to Tier 1 proposal below
        } finally {
          await unloadAiPack().catch(() => {});
          setThinking(false);
        }
      }

      appendMessage({
        role: 'assistant',
        text: `Classified as ${parsed.intent}. Review and confirm before saving:`,
        proposal: {
          intent: parsed.intent,
          title: parsed.cleaned || text,
          dueDate: parsed.dueDate || todayStr,
          dueTime: parsed.dueTime || '',
          rawText: parsed.raw,
          status: 'pending',
        },
      });
    },
    [appendMessage, answerLocalQuery, installedPack, todayStr]
  );

  const stopVoiceCapture = useCallback(async () => {
    setIsListening(false);
    setInterimText('');
    await voiceCtrl.stop().catch(() => {});
  }, [voiceCtrl]);

  const startVoiceCapture = useCallback(async () => {
    if (isListening) {
      await stopVoiceCapture();
      return;
    }
    if (!isNativeSpeechAvailable()) {
      Alert.alert('Offline Voice', 'On-device speech recognition requires the Android build. You can type directly below.');
      return;
    }
    const granted = await requestSpeechPermissions();
    if (!granted) {
      Alert.alert('Microphone Permission', 'Allow microphone access to speak to the Voice Companion.');
      return;
    }
    setIsListening(true);
    setInterimText('Listening…');
    try {
      await voiceCtrl.start({
        lang: 'auto',
        onInterim: (chunk) => setInterimText(chunk || 'Listening…'),
        onFinal: (finalChunk) => {
          setIsListening(false);
          setInterimText('');
          if (finalChunk && finalChunk.trim()) {
            handleSend(finalChunk.trim());
          }
        },
        onError: () => {
          setIsListening(false);
          setInterimText('');
        },
      });
    } catch {
      setIsListening(false);
      setInterimText('');
    }
  }, [isListening, stopVoiceCapture, voiceCtrl, handleSend]);

  // Auto-listen when launched via 350ms Orb long-press
  useEffect(() => {
    if (route?.params?.autoListen && !autoListenConsumedRef.current) {
      autoListenConsumedRef.current = true;
      const t = setTimeout(() => {
        startVoiceCapture();
      }, 150);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [route?.params?.autoListen, startVoiceCapture]);

  const updateProposalState = (msgId, updater) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.proposal ? { ...m, proposal: updater(m.proposal) } : m))
    );
  };

  const handleConfirmSave = async (msg) => {
    const p = msg.proposal;
    if (!p || p.status !== 'pending') return;
    try {
      if (p.intent === 'Reminder') {
        await addReminderItem({
          title: p.title,
          remind_date: p.dueDate || todayStr,
          remind_time: p.dueTime || '09:00',
          notes: 'Created via Offline Assistant',
        });
      } else if (p.intent === 'Voice Note') {
        await addVoiceNotePage({
          title: p.title.slice(0, 48) || 'Voice Note',
          content: p.title,
          raw_text: p.rawText || p.title,
        });
      } else {
        await saveTask({
          title: p.title,
          track_id: defaultTrackId,
          due_date: p.dueDate || todayStr,
          due_time: p.dueTime || '',
          priority_tag: p.intent === 'Action Item' ? 'urgent' : 'deep_work',
          notes: p.intent === 'Action Item' ? 'Action Item (Assistant)' : '',
        });
      }
      await refreshAllPinnedWidgetsFromDb().catch(() => {});
      updateProposalState(msg.id, (prev) => ({ ...prev, status: 'saved' }));
    } catch (err) {
      Alert.alert('Save Error', err?.message || 'Could not save item.');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              stopVoiceCapture();
              navigation.goBack();
            }}
            style={[styles.iconBtn, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}
          >
            <Ionicons name="chevron-back" size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.title, { color: theme.text }]}>Assistant</Text>
            <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
              Offline Voice &amp; Task Companion
            </Text>
          </View>
          <View
            style={[
              styles.tierBadge,
              {
                backgroundColor: installedPack ? 'rgba(16,185,129,0.16)' : theme.accentSoft,
                borderColor: installedPack ? '#10B981' : theme.accentBorder,
              },
            ]}
          >
            <Ionicons
              name={installedPack ? 'hardware-chip-outline' : 'flash-outline'}
              size={12}
              color={installedPack ? '#10B981' : theme.accent}
            />
            <Text
              style={{
                fontSize: 10,
                fontWeight: '800',
                color: installedPack ? '#10B981' : theme.accent,
              }}
            >
              {installedPack ? 'Offline · Tier 2' : 'Offline · Tier 1'}
            </Text>
          </View>
        </View>

        {/* Chat Stream */}
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <View key={msg.id} style={{ alignItems: isUser ? 'flex-end' : 'flex-start', gap: 6 }}>
                <View
                  style={[
                    styles.bubble,
                    isUser
                      ? { backgroundColor: theme.accent, borderBottomRightRadius: 4 }
                      : {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.accentBorder,
                          borderWidth: 1,
                          borderBottomLeftRadius: 4,
                        },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: isUser ? '700' : '600',
                      color: isUser ? '#FFFFFF' : theme.text,
                      lineHeight: 18,
                    }}
                  >
                    {msg.text}
                  </Text>
                </View>

                {msg.proposal ? (
                  <NeuCard
                    theme={theme}
                    radius={16}
                    padding={12}
                    style={{ width: '92%', borderColor: theme.accentBorder }}
                  >
                    <View style={styles.propHeader}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: theme.accent }}>
                        CONFIRM · {msg.proposal.intent.toUpperCase()}
                      </Text>
                      {msg.proposal.status === 'saved' ? (
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#10B981' }}>✓ Saved</Text>
                      ) : msg.proposal.status === 'cancelled' ? (
                        <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textMuted }}>Cancelled</Text>
                      ) : null}
                    </View>

                    {editingMsgId === msg.id ? (
                      <TextInput
                        value={editDraftTitle}
                        onChangeText={setEditDraftTitle}
                        onSubmitEditing={() => {
                          updateProposalState(msg.id, (prev) => ({
                            ...prev,
                            title: editDraftTitle.trim() || prev.title,
                          }));
                          setEditingMsgId(null);
                        }}
                        style={[
                          styles.editInput,
                          { backgroundColor: theme.trackBg, color: theme.text, borderColor: theme.accentBorder },
                        ]}
                      />
                    ) : (
                      <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, marginTop: 3 }}>
                        {msg.proposal.title}
                      </Text>
                    )}

                    {(msg.proposal.dueDate || msg.proposal.dueTime) ? (
                      <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 2 }}>
                        {msg.proposal.dueDate || ''}{msg.proposal.dueTime ? ` · ${msg.proposal.dueTime}` : ''}
                      </Text>
                    ) : null}

                    {msg.proposal.status === 'pending' ? (
                      <View style={styles.propActions}>
                        <TouchableOpacity
                          onPress={() => updateProposalState(msg.id, (prev) => ({ ...prev, status: 'cancelled' }))}
                          style={[styles.propBtn, { backgroundColor: theme.trackBg, borderColor: theme.border }]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            if (editingMsgId === msg.id) {
                              updateProposalState(msg.id, (prev) => ({
                                ...prev,
                                title: editDraftTitle.trim() || prev.title,
                              }));
                              setEditingMsgId(null);
                            } else {
                              setEditDraftTitle(msg.proposal.title);
                              setEditingMsgId(msg.id);
                            }
                          }}
                          style={[styles.propBtn, { backgroundColor: theme.trackBg, borderColor: theme.accentBorder }]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>
                            {editingMsgId === msg.id ? 'Apply' : 'Edit'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleConfirmSave(msg)}
                          style={[styles.propBtn, { backgroundColor: theme.accent, borderColor: theme.accent }]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>Save</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </NeuCard>
                ) : null}
              </View>
            );
          })}

          {thinking ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
              <ActivityIndicator size="small" color={theme.accent} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                Thinking offline…
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Live Voice Interim Banner */}
        {isListening ? (
          <View style={[styles.listenBar, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
            <Ionicons name="mic" size={14} color={theme.accent} />
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.accent, flex: 1 }} numberOfLines={1}>
              {interimText || 'Listening…'}
            </Text>
            <TouchableOpacity onPress={stopVoiceCapture}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.accent }}>Stop</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Quick Suggestion Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsContent}
        >
          {SUGGESTION_CHIPS.map((chip) => (
            <TouchableOpacity
              key={chip.id}
              onPress={() => {
                if (chip.id === 'scan_timetable') {
                  setScanSheetVisible(true);
                } else {
                  handleSend(chip.label);
                }
              }}
              style={[styles.chip, { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }]}
            >
              <Ionicons name={chip.icon} size={13} color={theme.accent} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>{chip.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Composer */}
        <View
          style={[
            styles.composer,
            {
              backgroundColor: theme.surfaceElevated,
              borderTopColor: theme.accentBorder,
              paddingBottom: Math.max(10, insets.bottom),
            },
          ]}
        >
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={() => handleSend(inputText)}
            placeholder="Ask or dictate a task, reminder, or note…"
            placeholderTextColor={theme.textSoft}
            style={[
              styles.composerInput,
              { backgroundColor: theme.trackBg, color: theme.text, borderColor: theme.border },
            ]}
          />
          <TouchableOpacity
            onPress={startVoiceCapture}
            accessibilityLabel="Voice input"
            style={[
              styles.composerBtn,
              {
                backgroundColor: isListening ? '#EF4444' : theme.accentSoft,
                borderColor: isListening ? '#EF4444' : theme.accentBorder,
              },
            ]}
          >
            <Ionicons name={isListening ? 'stop' : 'mic-outline'} size={18} color={isListening ? '#FFFFFF' : theme.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleSend(inputText)}
            accessibilityLabel="Send message"
            style={[styles.composerBtn, { backgroundColor: theme.accent, borderColor: theme.accent }]}
          >
            <Ionicons name="send" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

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
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: { fontSize: 18, fontWeight: '800' },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  chatContent: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
  },
  bubble: {
    maxWidth: '86%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 16,
  },
  propHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  editInput: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginTop: 6,
    fontSize: 12.5,
    fontWeight: '700',
  },
  propActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  propBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  listenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  chipsScroll: { maxHeight: 42, flexGrow: 0 },
  chipsContent: { paddingHorizontal: 14, gap: 7, alignItems: 'center', paddingBottom: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 12.5,
    fontWeight: '600',
  },
  composerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
