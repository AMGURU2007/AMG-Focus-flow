import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import NeuCard from '../components/NeuCard';
import NeuRecessed from '../components/NeuRecessed';
import { useApp } from '../context/AppContext';
import { cleanVoiceTranscript } from '../features/voice/voiceCleaner';
import {
  exportNoteAsPdf,
  exportNoteAsTxt,
  exportNoteAsWordDoc,
} from '../services/noteExportService';
import {
  VOICE_LANGUAGE_MODES,
  activateVoiceKeepAwake,
  commitFinalChunkDetailed,
  createVoiceSessionController,
  deactivateVoiceKeepAwake,
  isNativeSpeechAvailable,
  mergeCommittedAndInterim,
  normalizeAudioMetering,
  requestSpeechPermissions,
} from '../services/voiceEngine';
import {
  VOICE_MIC_PROFILES,
  VOICE_TRANSLATE_TARGETS,
  translateTranscriptChunk,
} from '../services/voiceTranslationService';

const BAR_WEIGHTS = [0.45, 0.8, 1, 0.72, 0.5];
const HEARING_THRESHOLD = 0.16;

const THINKING_FRAMEWORKS = [
  {
    id: 'first_principles',
    label: '🧠 First Principles',
    template:
      '\n\n--- FIRST-PRINCIPLES THINKING ---\n1. Core Problem: \n2. Assumptions to Question: \n3. Fundamental Truths: \n4. Cleanest Solution: \n',
  },
  {
    id: 'feynman',
    label: '🎓 Feynman Recall',
    template:
      '\n\n--- FEYNMAN CONCEPT TEST ---\n• Concept Name: \n• Explain Simply (No Jargon): \n• Where My Explanation Got Fuzzy (Gap): \n• Key Example / Analogy: \n',
  },
  {
    id: 'decision',
    label: '⚖️ Decision Matrix',
    template:
      '\n\n--- FAST DECISION MATRIX ---\n• Goal / Constraint: \n• Option A (1st & 2nd-Order Effects): \n• Option B (1st & 2nd-Order Effects): \n• Final Call & Next Action: \n',
  },
  {
    id: 'lab_bug',
    label: '🔬 Lab / Debug Log',
    template:
      '\n\n--- ENGINEERING / LAB LOG ---\n• Symptom Observed: \n• Root-Cause Hypothesis: \n• Experiment / Test Run: \n• Verified Fix: \n',
  },
];

function LiveAudioBars({ level, active, color, mutedColor }) {
  const [anims] = useState(() => BAR_WEIGHTS.map(() => new Animated.Value(0.18)));

  useEffect(() => {
    anims.forEach((anim, idx) => {
      const target = active
        ? Math.max(
            0.16,
            Math.min(1, level * BAR_WEIGHTS[idx] * 1.15 + (level >= HEARING_THRESHOLD ? 0.08 : 0))
          )
        : 0.16;
      Animated.timing(anim, {
        toValue: target,
        duration: 90,
        useNativeDriver: false,
      }).start();
    });
  }, [level, active, anims]);

  return (
    <View style={styles.barsWrap}>
      {anims.map((anim, idx) => (
        <Animated.View
          key={`bar-${idx}`}
          style={[
            styles.bar,
            {
              backgroundColor: active && level >= HEARING_THRESHOLD ? color : mutedColor,
              height: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [4, 24],
              }),
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function NotesScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const {
    theme,
    settings,
    saveSettingValue,
    voiceNotes,
    addVoiceNotePage,
    editVoiceNotePage,
    removeVoiceNotePage,
    registerTourTarget,
  } = useApp();

  const [pageIndex, setPageIndex] = useState(0);
  const [draftTitle, setDraftTitle] = useState('Untitled');
  // Two-buffer merge state: committedText (SQLite-backed) + liveInterimText (streaming words)
  const [committedText, setCommittedText] = useState('');
  const [liveInterimText, setLiveInterimText] = useState('');
  const [mode, setMode] = useState('FULL'); // 'FULL' | 'HINTS'
  const [voiceLang, setVoiceLang] = useState('auto'); // Default: Auto (Any Language)
  const [translateTarget, setTranslateTarget] = useState(settings?.voice_translate_target || 'none');
  const [keepBothLangs, setKeepBothLangs] = useState(settings?.voice_keep_both === '1');
  const [micProfile, setMicProfile] = useState(settings?.voice_mic_profile || 'auto');
  const [autoOpenMic, setAutoOpenMic] = useState(settings?.voice_auto_open_mic === '1');
  const [isTranslating, setIsTranslating] = useState(false);
  const [detectedLang, setDetectedLang] = useState('');
  const [activeRouteLabel, setActiveRouteLabel] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [statusNotice, setStatusNotice] = useState('');
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [rawText, setRawText] = useState('');
  const [cleanedText, setCleanedText] = useState('');
  const [showOriginalText, setShowOriginalText] = useState(
    settings?.voice_note_view_mode === 'original'
  );

  const nativeSpeechReady = isNativeSpeechAvailable();
  const activeNote = voiceNotes[pageIndex] || null;

  const noteInputRef = useRef(null);
  const [controller] = useState(() => createVoiceSessionController());

  const didAutoInitRef = useRef(false);
  const didAutoStartRef = useRef(false);
  const modeRef = useRef(mode);
  const activeNoteRef = useRef(activeNote);
  const draftTitleRef = useRef(draftTitle);
  const committedRef = useRef('');
  const rawRef = useRef('');
  const translateTargetRef = useRef(translateTarget);
  const keepBothRef = useRef(keepBothLangs);
  const detectedLangRef = useRef(detectedLang);
  const meteringActiveRef = useRef(false);
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    modeRef.current = mode;
    activeNoteRef.current = activeNote;
    draftTitleRef.current = draftTitle;
    committedRef.current = committedText;
    rawRef.current = rawText;
    translateTargetRef.current = translateTarget;
    keepBothRef.current = keepBothLangs;
    detectedLangRef.current = detectedLang;
  }, [mode, activeNote, draftTitle, committedText, rawText, translateTarget, keepBothLangs, detectedLang]);

  // Real microphone metering fallback for Expo Go
  const audioRecorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(audioRecorder, 100);

  // Ensure a fresh "Untitled" note page exists when opening Notes with 0 pages
  useEffect(() => {
    if (voiceNotes.length === 0 && !didAutoInitRef.current) {
      didAutoInitRef.current = true;
      addVoiceNotePage({ title: 'Untitled', content: '', mode: 'FULL' }).finally(() => {
        didAutoInitRef.current = false;
      });
    }
  }, [voiceNotes.length, addVoiceNotePage]);

  // Sync draft state when switching pages (adjusted during render to avoid cascading effects)
  const activeNoteId = activeNote?.id ?? null;
  const [prevNoteId, setPrevNoteId] = useState(activeNoteId);
  if (activeNoteId !== prevNoteId) {
    setPrevNoteId(activeNoteId);
    if (!activeNote) {
      setDraftTitle('Untitled');
      setCommittedText('');
      setRawText('');
      setCleanedText('');
      setShowOriginalText(false);
      setLiveInterimText('');
      setUndoStack([]);
      setRedoStack([]);
    } else {
      setDraftTitle(activeNote.title || 'Untitled');
      setCommittedText(activeNote.content || '');
      setRawText(activeNote.raw_text || '');
      setCleanedText(activeNote.cleaned_text || activeNote.content || '');
      setShowOriginalText(false);
      setLiveInterimText('');
      setMode(activeNote.mode === 'HINTS' ? 'HINTS' : 'FULL');
      setUndoStack([]);
      setRedoStack([]);
    }
  }

  if (voiceNotes.length > 0 && pageIndex >= voiceNotes.length) {
    setPageIndex(voiceNotes.length - 1);
  }

  const showNotice = useCallback((msg) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setStatusNotice(''), 2600);
  }, []);

  // Live Expo Go audio metering level
  useEffect(() => {
    if (!meteringActiveRef.current || !isListening) return undefined;
    if (recorderState?.metering != null) {
      const lvl = normalizeAudioMetering(recorderState.metering);
      const id = setTimeout(() => setAudioLevel(lvl), 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [recorderState?.metering, isListening]);

  // Attach continuous native speech listeners with 250ms auto-restart loop
  useEffect(() => {
    if (!nativeSpeechReady) return undefined;
    const detach = controller.attachListeners({
      onListeningChange: (active) => {
        setIsListening(active);
      },
      onVolumeChange: (lvl) => {
        setAudioLevel(lvl);
      },
      onLanguageDetected: (loc) => {
        setDetectedLang(loc);
      },
      onInterim: (transcript) => {
        setLiveInterimText(transcript);
      },
      onFinal: async (finalTranscript) => {
        let finalOut = finalTranscript;
        const dst = translateTargetRef.current;
        if (dst && dst !== 'none') {
          setIsTranslating(true);
          try {
            const tr = await translateTranscriptChunk({
              text: finalTranscript,
              targetLang: dst,
              detectedLocaleHint: detectedLangRef.current,
            });
            if (tr?.ok && !tr?.skipped && tr.translatedText) {
              finalOut = keepBothRef.current
                ? `${finalTranscript} → ${tr.translatedText}`
                : tr.translatedText;
            } else if (tr?.offline) {
              showNotice('Offline — kept original spoken text');
            }
          } finally {
            setIsTranslating(false);
          }
        }
        const prev = committedRef.current;
        const detailed = commitFinalChunkDetailed(
          rawRef.current,
          prev,
          finalOut,
          modeRef.current
        );
        setUndoStack((s) => [...s.slice(-29), prev]);
        setRedoStack([]);
        rawRef.current = detailed.rawText;
        committedRef.current = detailed.cleanedText;
        setRawText(detailed.rawText);
        setCleanedText(detailed.cleanedText);
        setCommittedText(detailed.cleanedText);
        setLiveInterimText('');
        const note = activeNoteRef.current;
        if (note) {
          editVoiceNotePage(note.id, {
            title: draftTitleRef.current || 'Untitled',
            content: detailed.cleanedText,
            raw_text: detailed.rawText,
            cleaned_text: detailed.cleanedText,
            mode: modeRef.current,
          });
        }
      },
      onError: (msg) => {
        if (msg) showNotice(msg);
      },
    });
    return () => {
      detach();
    };
  }, [nativeSpeechReady, editVoiceNotePage, controller, showNotice]);

  // Stop mic cleanly on unmount / navigate away
  useEffect(
    () => () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (meteringActiveRef.current) {
        meteringActiveRef.current = false;
        try {
          audioRecorder.stop();
        } catch {
          // ignore
        }
      }
      controller.stop();
      deactivateVoiceKeepAwake();
    },
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const stopMic = async () => {
    if (meteringActiveRef.current) {
      meteringActiveRef.current = false;
      try {
        await audioRecorder.stop();
      } catch {
        // ignore
      }
    }
    await controller.stop();
    setLiveInterimText('');
    setIsListening(false);
    setAudioLevel(0);
  };

  const handleToggleMic = async () => {
    if (isListening) {
      await stopMic();
      return;
    }

    if (nativeSpeechReady) {
      const perm = await requestSpeechPermissions();
      if (!perm.granted) {
        Alert.alert(
          'Microphone Permission Needed',
          'Allow microphone and speech recognition access to dictate directly into your notes.'
        );
        return;
      }
      try {
        setDetectedLang('');
        const res = await controller.start({ lang: voiceLang, micProfile });
        setIsListening(true);
        if (res?.route === 'bluetooth') setActiveRouteLabel('AirPods / BT Mic');
        else if (res?.route === 'far_field') setActiveRouteLabel('Far-Field Call Mic');
        else setActiveRouteLabel('');
      } catch (err) {
        setIsListening(false);
        showNotice(err?.message || 'Could not start speech recognition');
      }
      return;
    }

    // In Expo Go, native continuous speech recognition is NOT bundled by Expo Go.
    // Do NOT lock the microphone with audioRecorder.record() (that blocks the keyboard mic!).
    // Focus the TextInput cleanly so the user's keyboard 🎤 mic works immediately with Bluetooth & speaker audio.
    noteInputRef.current?.focus?.();
    showNotice('Expo Go: tap the 🎤 mic on your keyboard to dictate live (auto-translate works!). Hands-free mic activates in the APK.');
  };

  const handleTestMicLevelInExpoGo = async () => {
    if (isListening) {
      await stopMic();
      return;
    }
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm?.granted) {
        Alert.alert('Microphone Permission Needed', 'Allow mic access to test input volume.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      meteringActiveRef.current = true;
      await activateVoiceKeepAwake();
      setIsListening(true);
      showNotice('Testing mic level only (tap Stop before using keyboard mic).');
    } catch (err) {
      meteringActiveRef.current = false;
      setIsListening(false);
      showNotice(err?.message || 'Microphone test failed');
    }
  };

  const handleTranslateCurrentNote = async () => {
    const raw = mergeCommittedAndInterim(committedText, liveInterimText).trim();
    if (!raw) {
      showNotice('Speak or type text first to translate');
      return;
    }
    const dst = translateTarget === 'none' ? 'ta' : translateTarget;
    if (translateTarget === 'none') {
      setTranslateTarget('ta');
      saveSettingValue('voice_translate_target', 'ta');
    }
    setIsTranslating(true);
    try {
      const tr = await translateTranscriptChunk({
        text: raw,
        targetLang: dst,
        detectedLocaleHint: detectedLang,
      });
      if (tr?.ok && !tr?.skipped && tr.translatedText) {
        const nextText = keepBothLangs ? `${raw}\n→ ${tr.translatedText}` : tr.translatedText;
        setUndoStack((s) => [...s.slice(-29), committedText]);
        setRedoStack([]);
        setLiveInterimText('');
        setCommittedText(nextText);
        committedRef.current = nextText;
        if (activeNote) {
          editVoiceNotePage(activeNote.id, {
            title: draftTitle || 'Untitled',
            content: nextText,
            mode,
          });
        }
        showNotice(`Translated (${tr.sourceLang} → ${tr.targetLang})`);
      } else if (tr?.skipped) {
        showNotice('Already in target language');
      } else {
        showNotice('Offline — could not translate right now');
      }
    } finally {
      setIsTranslating(false);
    }
  };

  const handleManualBodyChange = (nextText) => {
    // User edits manually — treat current text as committed and clear interim buffer
    if (liveInterimText) setLiveInterimText('');
    if (nextText !== committedText) {
      setUndoStack((s) => [...s.slice(-29), committedText]);
      setRedoStack([]);
    }
    setCommittedText(nextText);
    committedRef.current = nextText;
    if (activeNote) {
      editVoiceNotePage(activeNote.id, {
        title: draftTitle || 'Untitled',
        content: nextText,
        mode,
      });
    }
  };

  const handleToggleMode = (nextMode) => {
    setMode(nextMode);
    if (activeNote) {
      editVoiceNotePage(activeNote.id, { mode: nextMode });
    }
  };

  const handleSelectVoiceLang = async (nextLang) => {
    setVoiceLang(nextLang);
    setDetectedLang('');
    if (isListening && nativeSpeechReady) {
      await controller.switchLanguage?.(nextLang);
    }
  };

  const handleInsertThinkingFramework = (tpl) => {
    const base = mergeCommittedAndInterim(committedText, liveInterimText).trimEnd();
    const next = `${base}${tpl.template}`;
    setUndoStack((s) => [...s.slice(-29), committedText]);
    setRedoStack([]);
    setLiveInterimText('');
    setCommittedText(next);
    committedRef.current = next;
    if (activeNote) {
      editVoiceNotePage(activeNote.id, {
        title: draftTitle || 'Untitled',
        content: next,
        mode,
      });
    }
    showNotice(`Inserted ${tpl.label}`);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, committedText]);
    setLiveInterimText('');
    setCommittedText(prev);
    committedRef.current = prev;
    if (activeNote) editVoiceNotePage(activeNote.id, { content: prev });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, committedText]);
    setLiveInterimText('');
    setCommittedText(next);
    committedRef.current = next;
    if (activeNote) editVoiceNotePage(activeNote.id, { content: next });
  };

  const handleCopy = async () => {
    const body = mergeCommittedAndInterim(committedText, liveInterimText).trim();
    const full = `${(draftTitle || 'Untitled').trim()}\n\n${body}`.trim();
    if (!body) {
      showNotice('Note is empty');
      return;
    }
    await Clipboard.setStringAsync(full);
    showNotice('Copied to clipboard');
  };

  const handleNewPage = async () => {
    await stopMic();
    await addVoiceNotePage({ title: 'Untitled', content: '', mode });
    setPageIndex(voiceNotes.length);
  };

  const handleGoPrev = async () => {
    if (pageIndex <= 0) return;
    await stopMic();
    setPageIndex((i) => Math.max(0, i - 1));
  };

  const handleGoNextOrNew = async () => {
    if (pageIndex < voiceNotes.length - 1) {
      await stopMic();
      setPageIndex((i) => Math.min(voiceNotes.length - 1, i + 1));
    } else {
      await handleNewPage();
    }
  };

  const handleDeletePage = () => {
    if (!activeNote) return;
    Alert.alert(
      'Delete Note Page?',
      `Permanently remove "${draftTitle || 'Untitled'}" from local storage?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await stopMic();
            await removeVoiceNotePage(activeNote.id);
          },
        },
      ]
    );
  };

  const handleExport = async (kind) => {
    if (!activeNote) {
      showNotice('Create a note first');
      return;
    }
    const payload = {
      ...activeNote,
      title: (draftTitle || 'Untitled').trim() || 'Untitled',
      content: mergeCommittedAndInterim(committedText, liveInterimText),
      mode,
    };
    try {
      if (kind === 'pdf') await exportNoteAsPdf(payload);
      else if (kind === 'txt') await exportNoteAsTxt(payload);
      else await exportNoteAsWordDoc(payload);
      showNotice(`Exported ${kind.toUpperCase()} offline`);
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Could not export note.');
    }
  };

  // Optional auto-open mic when user enables "Auto-Open Mic"
  useEffect(() => {
    if (!autoOpenMic || !nativeSpeechReady || didAutoStartRef.current || isListening) return;
    didAutoStartRef.current = true;
    const t = setTimeout(() => {
      handleToggleMic();
    }, 450);
    return () => clearTimeout(t);
  }, [autoOpenMic, nativeSpeechReady]);

  const handleSelectTranslateTarget = (id) => {
    setTranslateTarget(id);
    saveSettingValue('voice_translate_target', id);
    if (id !== 'none') {
      const label = VOICE_TRANSLATE_TARGETS.find((t) => t.id === id)?.label || id;
      showNotice(`Live output → ${label}`);
    }
  };

  const handleSelectMicProfile = (id) => {
    setMicProfile(id);
    saveSettingValue('voice_mic_profile', id);
    showNotice(`Mic profile: ${VOICE_MIC_PROFILES.find((m) => m.id === id)?.label || id}`);
  };

  const handleToggleAutoOpen = () => {
    const next = !autoOpenMic;
    setAutoOpenMic(next);
    saveSettingValue('voice_auto_open_mic', next ? '1' : '0');
    showNotice(next ? 'Auto-open Mic enabled' : 'Auto-open Mic off');
  };

  const handleToggleKeepBoth = () => {
    const next = !keepBothLangs;
    setKeepBothLangs(next);
    saveSettingValue('voice_keep_both', next ? '1' : '0');
  };

  const displayedContent = mergeCommittedAndInterim(committedText, liveInterimText);
  const livePolishedContent = useMemo(() => {
    const source = rawText || displayedContent || '';
    if (!source.trim()) return '';
    return cleanedText || cleanVoiceTranscript(source).cleaned || source;
  }, [cleanedText, rawText, displayedContent]);

  const handleSelectViewMode = (nextOriginal) => {
    setShowOriginalText(nextOriginal);
    saveSettingValue('voice_note_view_mode', nextOriginal ? 'original' : 'polished');
  };

  const handleUsePolished = () => {
    if (!livePolishedContent || livePolishedContent === committedText) return;
    handleManualBodyChange(livePolishedContent);
    setCleanedText(livePolishedContent);
    handleSelectViewMode(false);
    setStatusNotice('Polished transcript applied to note.');
  };
  const isHearing = isListening && audioLevel >= HEARING_THRESHOLD;
  const statusDotColor = isHearing
    ? '#10B981'
    : isListening
      ? theme.accent
      : theme.textSoft;
  const statusLabel = isHearing
    ? nativeSpeechReady
      ? 'Hearing...'
      : 'Mic Test: Loud'
    : isListening
      ? nativeSpeechReady
        ? 'Listening...'
        : 'Mic Test Active'
      : nativeSpeechReady
        ? 'Tap Mic to speak'
        : 'Expo Go · Use keyboard 🎤';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Full-screen Header */}
          <View
            ref={(el) => registerTourTarget('voice_notes_header', el)}
            collapsable={false}
            style={styles.header}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                stopMic();
                navigation.goBack();
              }}
              accessibilityLabel="Back to Home"
              style={[
                styles.backBtn,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="chevron-back" size={20} color={theme.text} />
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[styles.title, { color: theme.text }]}>Notes</Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.accent }}>
                Page {voiceNotes.length === 0 ? 1 : pageIndex + 1} of {Math.max(1, voiceNotes.length)}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  stopMic();
                  navigation.navigate('StickyNotes');
                }}
                accessibilityLabel="Open Sticky Notes"
                style={[
                  styles.stickyLinkBtn,
                  { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                ]}
              >
                <Ionicons name="document-text-outline" size={14} color={theme.accent} />
                <Text style={{ color: theme.accent, fontSize: 11, fontWeight: '800' }}>Sticky</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleNewPage}
                accessibilityLabel="New Note Page"
                style={[styles.newPageBtn, { backgroundColor: theme.accent }]}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>New</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Full Notes vs Key Hints Only */}
          <NeuRecessed theme={theme} radius={999} padding={4} style={styles.modeToggle}>
            {[
              { key: 'FULL', label: 'Full Notes' },
              { key: 'HINTS', label: 'Key Hints Only' },
            ].map((item) => {
              const active = mode === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  onPress={() => handleToggleMode(item.key)}
                  style={[styles.modeBtn, active && { backgroundColor: theme.accent }]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '800',
                      color: active ? '#FFFFFF' : theme.textMuted,
                    }}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </NeuRecessed>

          {/* Live Mic Control Bar (No overlay / popup) */}
          <NeuCard
            theme={theme}
            radius={18}
            padding={12}
            style={{
              marginBottom: 10,
              borderColor: isHearing
                ? '#10B981'
                : isListening
                  ? theme.accent
                  : theme.accentBorder,
            }}
          >
            <View style={styles.micRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={handleToggleMic}
                accessibilityLabel={isListening ? 'Stop voice typing' : 'Start voice typing'}
                style={[
                  styles.micBtn,
                  { backgroundColor: isListening ? '#EF4444' : theme.accent },
                ]}
              >
                <Ionicons name={isListening ? 'stop' : 'mic'} size={20} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={{ flex: 1 }}>
                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: statusDotColor,
                        shadowColor: statusDotColor,
                        shadowOpacity: isHearing ? 0.9 : 0,
                        shadowRadius: 6,
                      },
                    ]}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '800',
                      color: isHearing
                        ? '#10B981'
                        : isListening
                          ? theme.accent
                          : theme.textMuted,
                    }}
                  >
                    {statusLabel}
                  </Text>
                </View>
                <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 2 }}>
                  {isTranslating
                    ? 'Translating spoken phrase...'
                    : isListening
                      ? activeRouteLabel
                        ? `${activeRouteLabel} active · AEC/NS ON`
                        : mode === 'HINTS'
                          ? 'Extracting key hints as you speak'
                          : 'Streaming directly into your note'
                      : 'Speak or type directly into your note'}
                </Text>
              </View>

              <LiveAudioBars
                level={audioLevel}
                active={isListening}
                color="#10B981"
                mutedColor={theme.textSoft}
              />
            </View>

            {/* Clear Expo Go notice + separate optional Mic Level Test (never locks keyboard mic!) */}
            {!nativeSpeechReady ? (
              <View
                style={{
                  marginTop: 9,
                  backgroundColor: theme.accentSoft,
                  borderRadius: 12,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderWidth: 1,
                  borderColor: theme.accentBorder,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Text style={{ flex: 1, fontSize: 10.5, fontWeight: '700', color: theme.text, lineHeight: 15 }}>
                  Expo Go does not include native speech-to-text. Tap inside the note &amp; use your keyboard&apos;s <Text style={{ fontWeight: '800', color: theme.accent }}>🎤 mic</Text> (Bluetooth works!). Hands-free auto-typing runs in the APK.
                </Text>
                <TouchableOpacity
                  onPress={handleTestMicLevelInExpoGo}
                  style={{
                    backgroundColor: isListening ? '#EF4444' : theme.surfaceElevated,
                    borderWidth: 1,
                    borderColor: isListening ? '#EF4444' : theme.accentBorder,
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 9.5, fontWeight: '800', color: isListening ? '#FFFFFF' : theme.text }}>
                    {isListening ? 'Stop Test' : 'Test Mic'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Any-Language Auto-Detect + Quick Language Switcher */}
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              {VOICE_LANGUAGE_MODES.map((lm) => {
                const activeLang = voiceLang === lm.id;
                return (
                  <TouchableOpacity
                    key={lm.id}
                    onPress={() => handleSelectVoiceLang(lm.id)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: activeLang ? theme.accent : theme.trackBg,
                      borderWidth: 1,
                      borderColor: activeLang ? theme.accent : theme.accentBorderRecessed,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: '800',
                        color: activeLang ? '#FFFFFF' : theme.textMuted,
                      }}
                    >
                      {lm.id === 'auto'
                        ? detectedLang
                          ? `Auto · ${detectedLang}`
                          : 'Auto (Any Language)'
                        : lm.short}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Cross-Language Live Auto-Translate Output Script */}
            <View style={{ marginTop: 10, paddingTop: 9, borderTopWidth: 1, borderTopColor: theme.accentBorderRecessed }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.4 }}>
                  TRANSLATE OUTPUT SCRIPT (ON-DEMAND)
                </Text>
                <View style={{ flexDirection: 'row', gap: 5 }}>
                  {translateTarget !== 'none' ? (
                    <TouchableOpacity
                      onPress={handleToggleKeepBoth}
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 999,
                        backgroundColor: keepBothLangs ? theme.accentSoft : theme.trackBg,
                      }}
                    >
                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: keepBothLangs ? theme.accent : theme.textMuted }}>
                        {keepBothLangs ? 'Keep Both' : 'Target Only'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={handleToggleAutoOpen}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: autoOpenMic ? theme.accentSoft : theme.trackBg,
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: autoOpenMic ? theme.accent : theme.textMuted }}>
                      Auto-Open {autoOpenMic ? 'ON' : 'OFF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {VOICE_TRANSLATE_TARGETS.map((tt) => {
                    const active = translateTarget === tt.id;
                    return (
                      <TouchableOpacity
                        key={tt.id}
                        onPress={() => handleSelectTranslateTarget(tt.id)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 999,
                          backgroundColor: active ? '#10B981' : theme.trackBg,
                          borderWidth: 1,
                          borderColor: active ? '#10B981' : theme.accentBorderRecessed,
                        }}
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#FFFFFF' : theme.textMuted }}>
                          {tt.short}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Far-Field Room & AirPods / Bluetooth Mic Profile */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <Ionicons name="headset-outline" size={13} color={theme.textMuted} />
                {VOICE_MIC_PROFILES.map((mp) => {
                  const active = micProfile === mp.id;
                  return (
                    <TouchableOpacity
                      key={mp.id}
                      onPress={() => handleSelectMicProfile(mp.id)}
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: active ? theme.accentSoft : theme.trackBg,
                        borderWidth: 1,
                        borderColor: active ? theme.accent : theme.accentBorderRecessed,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: active ? theme.accent : theme.textMuted }}>
                        {mp.short}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={handleTranslateCurrentNote}
                  disabled={isTranslating}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: '#10B981',
                    opacity: isTranslating ? 0.6 : 1,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>
                    {isTranslating ? 'Translating…' : 'Translate Now'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </NeuCard>

          {statusNotice ? (
            <View
              style={[
                styles.toast,
                { backgroundColor: theme.accentSoft, borderColor: theme.accent },
              ]}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.accent }}>
                {statusNotice}
              </Text>
            </View>
          ) : null}

          {/* 1-Tap Thinking Kit Cognitive Frameworks */}
          <View style={{ marginBottom: 10 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.textMuted, marginBottom: 6, letterSpacing: 0.4 }}>
              THINKING KIT FRAMEWORKS (1-TAP INSERT)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 7 }}>
                {THINKING_FRAMEWORKS.map((fw) => (
                  <TouchableOpacity
                    key={fw.id}
                    activeOpacity={0.82}
                    onPress={() => handleInsertThinkingFramework(fw)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: 999,
                      backgroundColor: theme.surfaceElevated,
                      borderWidth: 1,
                      borderColor: theme.accentBorder,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>
                      {fw.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Book-Style Note Page Editor */}
          <NeuCard
            theme={theme}
            radius={22}
            padding={16}
            style={{
              borderLeftWidth: 4,
              borderLeftColor: theme.accent,
              minHeight: 340,
              marginBottom: 12,
            }}
          >
            <View style={styles.toolBar}>
              <TouchableOpacity
                disabled={undoStack.length === 0}
                onPress={handleUndo}
                accessibilityLabel="Undo"
                style={[styles.toolBtn, { backgroundColor: theme.trackBg, opacity: undoStack.length ? 1 : 0.4 }]}
              >
                <Ionicons name="arrow-undo" size={16} color={theme.text} />
              </TouchableOpacity>
              <TouchableOpacity
                disabled={redoStack.length === 0}
                onPress={handleRedo}
                accessibilityLabel="Redo"
                style={[styles.toolBtn, { backgroundColor: theme.trackBg, opacity: redoStack.length ? 1 : 0.4 }]}
              >
                <Ionicons name="arrow-redo" size={16} color={theme.text} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCopy}
                accessibilityLabel="Copy note"
                style={[styles.toolBtn, { backgroundColor: theme.accentSoft }]}
              >
                <Ionicons name="copy-outline" size={15} color={theme.accent} />
              </TouchableOpacity>
              <View style={{ flex: 1 }} />
              <View
                style={[
                  styles.polishSeg,
                  { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed },
                ]}
              >
                <TouchableOpacity
                  onPress={() => handleSelectViewMode(true)}
                  accessibilityLabel="View Original Transcript"
                  style={[styles.polishSegBtn, showOriginalText && { backgroundColor: theme.accent }]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: showOriginalText ? '#FFFFFF' : theme.textMuted,
                    }}
                  >
                    Original
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleSelectViewMode(false)}
                  accessibilityLabel="View Polished Transcript"
                  style={[styles.polishSegBtn, !showOriginalText && { backgroundColor: theme.accent }]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: !showOriginalText ? '#FFFFFF' : theme.textMuted,
                    }}
                  >
                    Polished
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={handleDeletePage}
                accessibilityLabel="Delete page"
                style={[styles.toolBtn, { backgroundColor: 'rgba(239,68,68,0.12)' }]}
              >
                <Ionicons name="trash-outline" size={15} color={theme.danger} />
              </TouchableOpacity>
            </View>

            {!showOriginalText && livePolishedContent && livePolishedContent !== displayedContent ? (
              <View
                style={[
                  styles.polishedStrip,
                  { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                ]}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.accent, flex: 1 }} numberOfLines={2}>
                  Polished preview ready
                </Text>
                <TouchableOpacity
                  onPress={handleUsePolished}
                  style={[styles.usePolishedBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>Use polished</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <TextInput
              value={draftTitle}
              onChangeText={(t) => {
                setDraftTitle(t);
                if (activeNote) {
                  editVoiceNotePage(activeNote.id, { title: t || 'Untitled' });
                }
              }}
              placeholder="Untitled"
              placeholderTextColor={theme.textSoft}
              style={[
                styles.noteTitleInput,
                { color: theme.text, borderBottomColor: theme.accentBorderRecessed },
              ]}
            />

            <TextInput
              ref={noteInputRef}
              value={showOriginalText ? (rawText || displayedContent) : (livePolishedContent || displayedContent)}
              onChangeText={(val) => {
                if (showOriginalText) {
                  setRawText(val);
                  if (activeNote) editVoiceNotePage(activeNote.id, { raw_text: val });
                } else {
                  handleManualBodyChange(val);
                }
              }}
              placeholder="Start typing or tap the Mic button to dictate directly into this note..."
              placeholderTextColor={theme.textSoft}
              multiline
              style={[styles.noteBodyInput, { color: theme.text }]}
            />
          </NeuCard>

          {/* Book-Style Page Navigation */}
          <View style={styles.navRow}>
            <TouchableOpacity
              disabled={pageIndex <= 0}
              onPress={handleGoPrev}
              style={[
                styles.navBtn,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.accentBorder,
                  opacity: pageIndex > 0 ? 1 : 0.45,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={16} color={theme.text} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text }}>
                Prev Page
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleGoNextOrNew}
              style={[styles.navBtn, { backgroundColor: theme.accent, borderColor: theme.accent }]}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' }}>
                {pageIndex < voiceNotes.length - 1 ? 'Next Page' : '+ New Page'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Offline File Export (OS Share Sheet — Zero Web Links) */}
          <NeuCard theme={theme} radius={18} padding={14} style={{ marginTop: 14 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text, marginBottom: 3 }}>
              Export Offline File
            </Text>
            <Text style={{ fontSize: 10.5, color: theme.textMuted, marginBottom: 10 }}>
              Shares a local file directly via your phone&apos;s Share Sheet. No web links.
            </Text>
            <View style={styles.exportRow}>
              {[
                { key: 'pdf', label: 'PDF', icon: 'document-text-outline' },
                { key: 'txt', label: '.txt', icon: 'reader-outline' },
                { key: 'doc', label: 'Word .doc', icon: 'briefcase-outline' },
              ].map((btn) => (
                <TouchableOpacity
                  key={btn.key}
                  onPress={() => handleExport(btn.key)}
                  style={[
                    styles.exportBtn,
                    { backgroundColor: theme.trackBg, borderColor: theme.accentBorderRecessed },
                  ]}
                >
                  <Ionicons name={btn.icon} size={16} color={theme.accent} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text }}>
                    {btn.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </NeuCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  newPageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  stickyLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  polishSeg: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 2,
    borderWidth: 1,
  },
  polishSegBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  polishedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  usePolishedBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeToggle: { flexDirection: 'row', marginBottom: 10 },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  micRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  barsWrap: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 26, paddingHorizontal: 2 },
  bar: { width: 3.5, borderRadius: 2 },
  toast: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    marginBottom: 10,
    alignItems: 'center',
  },
  toolBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  toolBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteTitleInput: {
    fontSize: 17,
    fontWeight: '800',
    paddingBottom: 8,
    marginBottom: 10,
    borderBottomWidth: 1,
  },
  noteBodyInput: {
    minHeight: 250,
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '500',
    textAlignVertical: 'top',
  },
  navRow: { flexDirection: 'row', gap: 10 },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  exportRow: { flexDirection: 'row', gap: 8 },
  exportBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
});
