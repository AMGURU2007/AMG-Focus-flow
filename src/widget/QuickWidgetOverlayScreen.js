import React, { useEffect, useRef, useState } from 'react';
import {
  DeviceEventEmitter,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  createReminder,
  createStickyNote,
  createTask,
  createTrack,
  createVoiceNote,
  getAllSettings,
  getTracks,
  initDatabase,
} from '../db/database';
import {
  scheduleReminderNotification,
  scheduleTaskWindowReminder,
} from '../services/notificationService';
import {
  addMinutesToHHMM,
  formatDateYYYYMMDD,
  formatTimeHHMM,
  subtractMinutesFromHHMM,
} from '../services/taskWindowEngine';
import { cycleSmileyWidgetInteraction } from '../services/widgetBlocksService';
import {
  finishWidgetOverlay,
  openMainAppFromOverlay,
} from '../services/usageStatsService';
import {
  VOICE_LANGUAGE_MODES,
  commitFinalChunkDetailed,
  createVoiceSessionController,
  isNativeSpeechAvailable,
  mergeCommittedAndInterim,
  requestSpeechPermissions,
} from '../services/voiceEngine';
import { processVoiceTranscript } from '../features/voice/intentParser';
import { buildTheme } from '../theme/tokens';
import {
  STICKY_PAPER_COLORS,
  STICKY_PAPER_STYLES,
  getPaperColorMeta,
} from './stickyPaperPresets';
import {
  SMART_INPUT_CHIPS,
  buildSmartFallbackTitle,
} from '../components/SmartStarterStrip';
import { refreshAllPinnedWidgetsFromDb } from './widgetBridge';

const OVERLAY_MODES = [
  { id: 'task', label: 'Task', icon: 'flash-outline' },
  { id: 'todo', label: 'To-Do', icon: 'checkbox-outline' },
  { id: 'reminder', label: 'Reminder', icon: 'alarm-outline' },
  { id: 'sticky', label: 'Sticky Note', icon: 'document-text-outline' },
  { id: 'voice', label: 'Voice Note', icon: 'mic-outline' },
];

const QUICK_TASK_CHIPS = [
  { id: '30', label: '+30m', minutes: 30 },
  { id: '60', label: '+1h', minutes: 60 },
  { id: '120', label: '+2h', minutes: 120 },
  { id: '18:00', label: '6:00 PM', fixed: '18:00' },
];

const REMINDER_OFFSETS = [5, 15, 30, 60];

const OVERLAY_STICKY_STYLES = STICKY_PAPER_STYLES.filter((s) =>
  ['curled', 'pushpin', 'paperclip', 'torn', 'lined'].includes(s.id)
);

function normalizeOverlayMode(rawMode = 'task') {
  const m = String(rawMode || 'task').toLowerCase().trim();
  if (m === 'mic' || m === 'voice') return 'voice';
  if (['task', 'todo', 'reminder', 'sticky'].includes(m)) return m;
  return 'task';
}

function intentToTarget(intent) {
  if (intent === 'Reminder') return 'reminder';
  if (intent === 'Action Item') return 'action';
  if (intent === 'Task') return 'task';
  return 'note';
}

function QuickWidgetOverlayInner({ initialMode = 'task', initialOpenDropdown = true }) {
  const [mode, setMode] = useState(() => normalizeOverlayMode(initialMode));
  const [dropdownOpen, setDropdownOpen] = useState(Boolean(initialOpenDropdown));
  const [theme, setTheme] = useState(() => buildTheme('dark', 'coral'));
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Task / To-Do options
  const [taskChip, setTaskChip] = useState('60');
  const [isRoutine, setIsRoutine] = useState(false);

  // Reminder options
  const [reminderOffset, setReminderOffset] = useState(15);
  const [customTime, setCustomTime] = useState('');

  // Sticky Note options
  const [stickyColor, setStickyColor] = useState(STICKY_PAPER_COLORS[0].hex);
  const [paperStyle, setPaperStyle] = useState('curled');

  // Voice Note state (Any-Language Auto-Detect default) + Save Target + Tier 1 Cleaner
  const controllerRef = useRef(null);
  const committedRef = useRef('');
  const rawCommittedRef = useRef('');
  const voiceTargetManualRef = useRef(false);
  const [voiceTarget, setVoiceTarget] = useState('note'); // 'task' | 'action' | 'reminder' | 'note'
  const [rawVoiceText, setRawVoiceText] = useState('');
  const [cleanedVoiceText, setCleanedVoiceText] = useState('');
  const [detectedIntent, setDetectedIntent] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [voiceLang, setVoiceLang] = useState('auto');
  const [detectedLang, setDetectedLang] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [interimText, setInterimText] = useState('');

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('onQuickOverlayIntent', (payload) => {
      if (!payload) return;
      setErrorMsg('');
      setMode(normalizeOverlayMode(payload.mode));
      setDropdownOpen(Boolean(payload.openDropdown));
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await initDatabase();
        const s = await getAllSettings();
        if (!alive) return;
        const baseMode = s.theme_mode === 'dark' ? 'dark' : 'light';
        setTheme(
          buildTheme(baseMode, s.color_theme || 'coral', {
            customAccentHex: s.custom_accent_hex,
          })
        );
      } catch {
        // default frosted theme already loaded
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const stopVoiceSession = async () => {
    try {
      await controllerRef.current?.stop?.();
    } catch {
      // ignore
    }
    controllerRef.current = null;
    setIsListening(false);
    setVolumeLevel(0);
    setInterimText('');
  };

  useEffect(() => {
    if (mode !== 'voice') {
      const id = setTimeout(() => {
        stopVoiceSession();
      }, 0);
      return () => clearTimeout(id);
    }
    let cancelled = false;
    let detach = () => {};

    (async () => {
      setErrorMsg('');
      const perm = await requestSpeechPermissions();
      if (cancelled) return;
      if (!perm?.granted) {
        setErrorMsg('Allow microphone access to capture voice notes.');
        return;
      }
      if (!isNativeSpeechAvailable()) {
        setErrorMsg('Type or use your keyboard mic to capture a quick note.');
        return;
      }
      const ctrl = createVoiceSessionController();
      controllerRef.current = ctrl;
      detach = ctrl.attachListeners({
        onListeningChange: (val) => {
          if (!cancelled) setIsListening(Boolean(val));
        },
        onVolumeChange: (vol) => {
          if (!cancelled) setVolumeLevel(Number(vol) || 0);
        },
        onLanguageDetected: (loc) => {
          if (!cancelled) setDetectedLang(loc);
        },
        onInterim: (chunk) => {
          if (!cancelled) setInterimText(chunk);
        },
        onFinal: (chunk) => {
          if (cancelled) return;
          const detailed = commitFinalChunkDetailed(
            rawCommittedRef.current,
            committedRef.current,
            chunk,
            'FULL'
          );
          rawCommittedRef.current = detailed.rawText;
          committedRef.current = detailed.cleanedText;
          setRawVoiceText(detailed.rawText);
          setCleanedVoiceText(detailed.cleanedText);
          setText(detailed.cleanedText);
          setDetectedIntent(detailed.intent);
          if (!voiceTargetManualRef.current) {
            setVoiceTarget(intentToTarget(detailed.intent));
          }
          setInterimText('');
        },
        onError: (msg) => {
          if (!cancelled) setErrorMsg(String(msg || ''));
        },
      });
      await ctrl.start({ lang: voiceLang });
    })();

    return () => {
      cancelled = true;
      detach?.();
      stopVoiceSession();
    };
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSwitchVoiceLang = async (nextLang) => {
    setVoiceLang(nextLang);
    setDetectedLang('');
    await controllerRef.current?.switchLanguage?.(nextLang);
  };

  const handleClose = async () => {
    await stopVoiceSession();
    await finishWidgetOverlay();
  };

  // ONLY Weekly Insights (`Stats`) and `Customize` (`WidgetStudio`) open the full app
  const handleOpenApp = async (route) => {
    await stopVoiceSession();
    await openMainAppFromOverlay(route);
  };

  const handleSave = async () => {
    if (saving) return;
    setErrorMsg('');

    const rawFinal =
      mode === 'voice'
        ? mergeCommittedAndInterim(committedRef.current || text, interimText).trim()
        : text.trim();
    const finalText = rawFinal || buildSmartFallbackTitle(mode);

    setSaving(true);
    try {
      await initDatabase();
      const settings = await getAllSettings();
      const now = new Date();
      const todayStr = formatDateYYYYMMDD(now);
      const nowHHMM = formatTimeHHMM(now);

      if (mode === 'task' || mode === 'todo') {
        const tracks = await getTracks(false);
        let trackId = tracks[0]?.id || null;
        if (!trackId) {
          trackId = await createTrack({
            name: 'General',
            color_hex: theme.accent || '#FF5A36',
            icon_name: 'rocket-outline',
            goal_type: 'GOAL',
            target_minutes: 600,
            period: 'WEEKLY',
          });
        }
        const chip = QUICK_TASK_CHIPS.find((c) => c.id === taskChip) || QUICK_TASK_CHIPS[1];
        const dueTime = chip.fixed ? chip.fixed : addMinutesToHHMM(nowHHMM, chip.minutes || 60);
        const fromTime = subtractMinutesFromHHMM(dueTime, 60);
        const id = await createTask({
          track_id: trackId,
          title: finalText,
          scheduled_date: todayStr,
          from_time: fromTime,
          to_time: dueTime,
          visible_from_time: subtractMinutesFromHHMM(fromTime, 30),
          due_time: dueTime,
          pre_alert_minutes: 15,
          task_type: isRoutine ? 'ROUTINE' : 'NORMAL',
          priority: 1,
          pin_to_widget: 1,
        });
        await scheduleTaskWindowReminder(
          {
            id,
            title: finalText,
            scheduled_date: todayStr,
            from_time: fromTime,
            to_time: dueTime,
            pre_alert_minutes: 15,
          },
          settings
        ).catch(() => {});
      } else if (mode === 'reminder') {
        const validCustom = /^([01]\d|2[0-3]):[0-5]\d$/.test(customTime.trim());
        const targetTime = validCustom
          ? customTime.trim()
          : addMinutesToHHMM(nowHHMM, reminderOffset);
        const remId = await createReminder({
          title: finalText,
          reminder_date: todayStr,
          reminder_time: targetTime,
          reminder_type: 'REMINDER',
          pre_alert_minutes: 0,
          repeat_daily: 0,
        });
        await scheduleReminderNotification({
          id: remId,
          title: finalText,
          reminder_date: todayStr,
          reminder_time: targetTime,
          reminder_type: 'REMINDER',
          pre_alert_minutes: 0,
          repeat_daily: 0,
        }).catch(() => {});
      } else if (mode === 'sticky') {
        await createStickyNote({
          content: finalText,
          color: stickyColor,
          paper_style: paperStyle,
          font_size: 'medium',
          font_style: 'handwritten',
        });
      } else if (mode === 'voice') {
        await stopVoiceSession();
        const rawCandidate = mergeCommittedAndInterim(
          rawVoiceText || text,
          interimText
        ).trim();
        const parsed = rawCandidate
          ? processVoiceTranscript(rawCandidate, { now })
          : { raw: finalText, cleaned: finalText, intent: 'Voice Note', dueDate: null, dueTime: null };
        const rawFinal = parsed.raw || finalText;
        const cleanedFinal = parsed.cleaned || finalText;
        const activeText = showOriginal ? rawFinal : cleanedFinal;
        const saveDate = parsed.dueDate || todayStr;

        if (voiceTarget === 'reminder') {
          const targetTime = parsed.dueTime || addMinutesToHHMM(nowHHMM, reminderOffset);
          const remId = await createReminder({
            title: activeText,
            reminder_date: saveDate,
            reminder_time: targetTime,
            reminder_type: 'REMINDER',
            pre_alert_minutes: 0,
            repeat_daily: 0,
          });
          await scheduleReminderNotification({
            id: remId,
            title: activeText,
            reminder_date: saveDate,
            reminder_time: targetTime,
            reminder_type: 'REMINDER',
            pre_alert_minutes: 0,
            repeat_daily: 0,
          }).catch(() => {});
        } else if (voiceTarget === 'task' || voiceTarget === 'action') {
          const tracks = await getTracks(false);
          let trackId = tracks[0]?.id || null;
          if (!trackId) {
            trackId = await createTrack({
              name: 'General',
              color_hex: theme.accent || '#FF5A36',
              icon_name: 'rocket-outline',
              goal_type: 'GOAL',
              target_minutes: 600,
              period: 'WEEKLY',
            });
          }
          const dueTime = parsed.dueTime || addMinutesToHHMM(nowHHMM, voiceTarget === 'action' ? 45 : 60);
          const fromTime = subtractMinutesFromHHMM(dueTime, voiceTarget === 'action' ? 30 : 45);
          const taskTitle =
            voiceTarget === 'action' && !/^action:/i.test(activeText)
              ? `Action: ${activeText}`
              : activeText;
          const id = await createTask({
            track_id: trackId,
            title: taskTitle,
            scheduled_date: saveDate,
            from_time: fromTime,
            to_time: dueTime,
            visible_from_time: subtractMinutesFromHHMM(fromTime, 15),
            due_time: dueTime,
            pre_alert_minutes: 15,
            task_type: 'NORMAL',
            priority: voiceTarget === 'action' ? 2 : 1,
            pin_to_widget: 1,
          });
          await scheduleTaskWindowReminder(
            {
              id,
              title: taskTitle,
              scheduled_date: saveDate,
              from_time: fromTime,
              to_time: dueTime,
              pre_alert_minutes: 15,
            },
            settings
          ).catch(() => {});
        } else {
          await createVoiceNote({
            title: activeText.slice(0, 32) || 'Untitled',
            content: activeText,
            raw_text: rawFinal,
            cleaned_text: cleanedFinal,
            mode: 'FULL',
          });
        }
      }

      await cycleSmileyWidgetInteraction(true);
      await refreshAllPinnedWidgetsFromDb();
      await finishWidgetOverlay();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save right now.');
    } finally {
      setSaving(false);
    }
  };

  const isDark = theme.isDark;
  const frostedBg = isDark ? 'rgba(24, 27, 36, 0.94)' : 'rgba(255, 255, 255, 0.95)';
  const frostedBorder = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.12)';
  const pillBg = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.06)';
  const stickyMeta = getPaperColorMeta(stickyColor);
  const voiceBaseText = showOriginal ? rawVoiceText || text : cleanedVoiceText || text;
  const liveMicDisplay = mergeCommittedAndInterim(voiceBaseText, interimText);
  const hasCleanedDiff = Boolean(rawVoiceText && cleanedVoiceText && rawVoiceText !== cleanedVoiceText);
  const activeModeMeta = OVERLAY_MODES.find((m) => m.id === mode) || OVERLAY_MODES[0];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <Pressable style={styles.backdrop} onPress={handleClose} />

      <View
        style={[
          styles.floatingCard,
          {
            backgroundColor: frostedBg,
            borderColor: frostedBorder,
          },
        ]}
      >
        {/* Top `+ Add` Dropdown Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setDropdownOpen((p) => !p)}
            style={[
              styles.dropdownTrigger,
              { backgroundColor: theme.accent },
            ]}
          >
            <Ionicons name={activeModeMeta.icon} size={13} color="#FFFFFF" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
              + Add: {activeModeMeta.label}
            </Text>
            <Ionicons
              name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={14}
              color="#FFFFFF"
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleClose}
            style={[styles.closeBtn, { backgroundColor: pillBg }]}
          >
            <Ionicons name="close" size={16} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* Single Unified Selector Dropdown: Task | To-Do | Reminder | Sticky Note | Voice Note */}
        {dropdownOpen ? (
          <View style={[styles.dropdownMenu, { backgroundColor: pillBg, borderColor: frostedBorder }]}>
            {OVERLAY_MODES.map((m) => {
              const active = mode === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => {
                    setErrorMsg('');
                    setMode(m.id);
                    setDropdownOpen(false);
                  }}
                  style={[
                    styles.dropdownItem,
                    {
                      backgroundColor: active ? theme.accent : 'rgba(0,0,0,0)',
                    },
                  ]}
                >
                  <Ionicons
                    name={m.icon}
                    size={13}
                    color={active ? '#FFFFFF' : theme.textMuted}
                  />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: active ? '#FFFFFF' : theme.text,
                    }}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        {/* Input Body */}
        {mode === 'sticky' ? (
          <View
            style={[
              styles.stickyPaper,
              {
                backgroundColor: stickyColor,
                borderRadius: paperStyle === 'torn' ? 6 : 16,
              },
            ]}
          >
            <TextInput
              autoFocus
              multiline
              value={text}
              onChangeText={setText}
              placeholder="Write a realistic paper sticky note..."
              placeholderTextColor="rgba(30,41,59,0.45)"
              style={{
                minHeight: 74,
                textAlignVertical: 'top',
                color: stickyMeta.ink,
                fontSize: 13.5,
                fontWeight: '700',
                fontFamily: 'serif',
              }}
            />
          </View>
        ) : mode === 'voice' ? (
          <View
            style={[
              styles.micBox,
              {
                backgroundColor: pillBg,
                borderColor: isListening ? theme.accent : frostedBorder,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 5,
                    backgroundColor: isListening ? '#10B981' : theme.textSoft,
                  }}
                />
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                  {isListening && volumeLevel > 0.15
                    ? 'Hearing...'
                    : isListening
                      ? 'Listening...'
                      : 'Voice Note'}
                  {voiceLang === 'auto' && detectedLang ? ` · ${detectedLang}` : ''}
                </Text>
              </View>
              {hasCleanedDiff ? (
                <TouchableOpacity
                  onPress={() => setShowOriginal((p) => !p)}
                  style={[
                    styles.miniChip,
                    {
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      backgroundColor: showOriginal ? theme.trackBg : 'rgba(16,185,129,0.2)',
                      borderWidth: 1,
                      borderColor: showOriginal ? frostedBorder : '#10B981',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 9.5, fontWeight: '800', color: showOriginal ? theme.text : '#10B981' }}>
                    {showOriginal ? 'Original' : 'Polished'}
                  </Text>
                </TouchableOpacity>
              ) : detectedIntent ? (
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#10B981' }}>
                  {detectedIntent}
                </Text>
              ) : null}
            </View>

            {/* Quick Destination Selector: Task | Action Item | Reminder | Voice Note */}
            <View style={{ flexDirection: 'row', gap: 5, marginBottom: 6 }}>
              {[
                { id: 'task', label: 'Task' },
                { id: 'action', label: 'Action Item' },
                { id: 'reminder', label: 'Reminder' },
                { id: 'note', label: 'Voice Note' },
              ].map((vt) => {
                const sel = voiceTarget === vt.id;
                return (
                  <TouchableOpacity
                    key={vt.id}
                    onPress={() => {
                      voiceTargetManualRef.current = true;
                      setVoiceTarget(vt.id);
                    }}
                    style={[
                      styles.miniChip,
                      {
                        flex: 1,
                        alignItems: 'center',
                        paddingVertical: 4,
                        paddingHorizontal: 4,
                        backgroundColor: sel ? '#10B981' : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 9, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }} numberOfLines={1}>
                      {vt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Language Chips (Auto Any Language / English / Tamil / Hindi) */}
            <View style={{ flexDirection: 'row', gap: 5, marginBottom: 8 }}>
              {VOICE_LANGUAGE_MODES.map((lm) => {
                const sel = voiceLang === lm.id;
                return (
                  <TouchableOpacity
                    key={lm.id}
                    onPress={() => handleSwitchVoiceLang(lm.id)}
                    style={[
                      styles.miniChip,
                      {
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        backgroundColor: sel ? theme.accent : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                      {lm.short}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              multiline
              value={liveMicDisplay}
              onChangeText={(val) => {
                committedRef.current = val;
                rawCommittedRef.current = val;
                if (showOriginal) {
                  setRawVoiceText(val);
                } else {
                  setCleanedVoiceText(val);
                }
                setText(val);
              }}
              placeholder="Speak in any language (Auto-Detect) or type..."
              placeholderTextColor={theme.textSoft}
              style={{
                minHeight: 56,
                maxHeight: 110,
                textAlignVertical: 'top',
                color: theme.text,
                fontSize: 13,
                fontWeight: '600',
              }}
            />
          </View>
        ) : (
          <TextInput
            autoFocus={!dropdownOpen}
            value={text}
            onChangeText={setText}
            placeholder={
              mode === 'reminder'
                ? 'What should I remind you about?'
                : mode === 'todo'
                  ? 'Add a quick checklist to-do...'
                  : 'Add a focus task...'
            }
            placeholderTextColor={theme.textSoft}
            style={[
              styles.input,
              {
                backgroundColor: pillBg,
                color: theme.text,
                borderColor: frostedBorder,
              },
            ]}
          />
        )}

        {!text.trim() && mode !== 'voice' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(SMART_INPUT_CHIPS[mode] || SMART_INPUT_CHIPS.task).map((chipText, idx) => (
                <TouchableOpacity
                  key={`qws-${idx}`}
                  onPress={() => setText(chipText)}
                  style={[
                    styles.miniChip,
                    { backgroundColor: pillBg, borderWidth: 1, borderColor: frostedBorder },
                  ]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                    {chipText.replace(/\n/g, ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        ) : null}

        {/* Mode-specific compact controls */}
        {(mode === 'task' || mode === 'todo') ? (
          <View style={styles.optionRow}>
            {QUICK_TASK_CHIPS.map((c) => {
              const sel = taskChip === c.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => setTaskChip(c.id)}
                  style={[
                    styles.miniChip,
                    { backgroundColor: sel ? theme.accent : pillBg },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {c.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              onPress={() => setIsRoutine((p) => !p)}
              style={[
                styles.miniChip,
                {
                  marginLeft: 'auto',
                  backgroundColor: isRoutine ? 'rgba(16,185,129,0.2)' : pillBg,
                  borderWidth: 1,
                  borderColor: isRoutine ? '#10B981' : 'rgba(0,0,0,0)',
                },
              ]}
            >
              <Text style={{ fontSize: 10, fontWeight: '800', color: isRoutine ? '#10B981' : theme.textMuted }}>
                Routine
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {mode === 'reminder' ? (
          <View style={[styles.optionRow, { alignItems: 'center' }]}>
            {REMINDER_OFFSETS.map((m) => {
              const sel = reminderOffset === m && !customTime.trim();
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => {
                    setCustomTime('');
                    setReminderOffset(m);
                  }}
                  style={[
                    styles.miniChip,
                    { backgroundColor: sel ? theme.accent : pillBg },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                    {m}m
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TextInput
              value={customTime}
              onChangeText={setCustomTime}
              placeholder="HH:mm"
              placeholderTextColor={theme.textSoft}
              style={[
                styles.customTimeInput,
                { backgroundColor: pillBg, color: theme.text, borderColor: frostedBorder },
              ]}
            />
          </View>
        ) : null}

        {mode === 'sticky' ? (
          <View style={{ gap: 8, marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 9 }}>
              {STICKY_PAPER_COLORS.map((c) => (
                <TouchableOpacity
                  key={c.key}
                  onPress={() => setStickyColor(c.hex)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: c.hex,
                    borderWidth: stickyColor === c.hex ? 2.5 : 1,
                    borderColor: stickyColor === c.hex ? theme.accent : 'rgba(15,23,42,0.2)',
                  }}
                />
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {OVERLAY_STICKY_STYLES.map((ps) => {
                  const sel = paperStyle === ps.id;
                  return (
                    <TouchableOpacity
                      key={ps.id}
                      onPress={() => setPaperStyle(ps.id)}
                      style={[
                        styles.miniChip,
                        { backgroundColor: sel ? theme.accent : pillBg },
                      ]}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: sel ? '#FFFFFF' : theme.text }}>
                        {ps.short}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        ) : null}

        {errorMsg ? (
          <Text style={{ fontSize: 11, fontWeight: '700', color: '#EF4444', marginBottom: 8 }}>
            {errorMsg}
          </Text>
        ) : null}

        {/* Save Button + STRICTLY ONLY Weekly Insights & Customize Open Full App */}
        <View style={styles.footerRow}>
          <TouchableOpacity
            onPress={() => handleOpenApp('Stats')}
            style={styles.subtleLink}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
              Weekly Insights
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleOpenApp('WidgetStudio')}
            style={styles.subtleLink}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
              Customize
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            disabled={saving}
            onPress={handleSave}
            style={[styles.saveBtn, { backgroundColor: theme.accent, marginLeft: 'auto' }]}
          >
            <Ionicons name="checkmark" size={15} color="#FFFFFF" />
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' }}>
              {saving ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export default function QuickWidgetOverlayScreen(props) {
  return (
    <SafeAreaProvider>
      <QuickWidgetOverlayInner
        initialMode={props?.mode || 'task'}
        initialOpenDropdown={props?.openDropdown !== false}
      />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-start',
    paddingTop: 68,
    paddingHorizontal: 14,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.30)',
  },
  floatingCard: {
    borderRadius: 26,
    padding: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.30,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  dropdownMenu: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 8,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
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
  stickyPaper: {
    padding: 11,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.14)',
  },
  micBox: {
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    marginBottom: 10,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  customTimeInput: {
    marginLeft: 'auto',
    width: 68,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: '700',
    borderWidth: 1,
    textAlign: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  subtleLink: {
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
  },
});
