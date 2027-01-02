/**
 * Production Voice-Typing Engine (5-Step Continuous Any-Language Dictation)
 * - Standalone native speech-to-text powered by `expo-speech-recognition`
 *   (zero Expo Go dependency in APK / Play Store builds).
 * - Safely guarded with `ExecutionEnvironment.StoreClient` + `requireOptionalNativeModule`
 *   so Expo Go never crashes on boot or tap.
 * - Features:
 *   1. Auto (Any Language) mode + quick language switches (English, Tamil, Hindi)
 *   2. Continuous dictation (`continuous: true`, `interimResults: true`, `addsPunctuation: true`,
 *      `requiresOnDeviceRecognition: false`, `EXTRA_ENABLE_LANGUAGE_DETECTION: true`)
 *   3. Two-buffer merge (`committedText` + `liveInterimText`)
 *   4. Resilient 200ms auto-restart loop when mic toggle remains ON
 *   5. Normalized real-time volume level (-2..10 -> 0..1) for live "Hearing..." sound bars
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as KeepAwake from 'expo-keep-awake';
import { normalizeCloudConfig } from '../config/cloudConfig';
import { processVoiceTranscript } from '../features/voice/intentParser';
import { extractKeyHints } from './hintExtractor';
import { disableVoiceMicRouting, enableVoiceMicRouting } from './usageStatsService';

const KEEP_AWAKE_TAG = 'amg-voice-notes';
const RESTART_DEBOUNCE_MS = 200;

export const VOICE_LANGUAGE_MODES = [
  { id: 'auto', label: 'Auto (Any Language)', short: 'Auto', locale: '' },
  { id: 'en-IN', label: 'English', short: 'English', locale: 'en-IN' },
  { id: 'ta-IN', label: 'Tamil', short: 'தமிழ்', locale: 'ta-IN' },
  { id: 'hi-IN', label: 'Hindi', short: 'हिन्दी', locale: 'hi-IN' },
];

export const AUTO_DETECT_ALLOWED_LANGUAGES = [
  'en-IN',
  'en-US',
  'ta-IN',
  'hi-IN',
  'te-IN',
  'kn-IN',
  'ml-IN',
];

function pickBestTranscript(results = []) {
  if (!Array.isArray(results) || results.length === 0) return '';
  let best = results[0];
  let bestConf = Number(best?.confidence ?? -1);
  for (let i = 1; i < results.length; i += 1) {
    const c = Number(results[i]?.confidence ?? -1);
    const txt = String(results[i]?.transcript || '').trim();
    if (txt && c > bestConf) {
      best = results[i];
      bestConf = c;
    }
  }
  return String(best?.transcript || '').trim();
}

let cachedModuleChecked = false;
let cachedSpeechModule = null;

export function getSpeechRecognitionModule() {
  if (cachedModuleChecked) return cachedSpeechModule;
  cachedModuleChecked = true;

  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  const optionalNative = requireOptionalNativeModule('ExpoSpeechRecognition');
  if (isExpoGo || !optionalNative) {
    cachedSpeechModule = null;
    return null;
  }

  try {
    // Only require the JS wrapper after confirming the native module is present
    const pkg = require('expo-speech-recognition');
    cachedSpeechModule = pkg?.ExpoSpeechRecognitionModule || optionalNative;
  } catch {
    cachedSpeechModule = optionalNative || null;
  }
  return cachedSpeechModule;
}

export function isNativeSpeechAvailable() {
  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  if (isExpoGo) return false;
  const optionalNative = requireOptionalNativeModule('ExpoSpeechRecognition');
  if (!optionalNative) return false;

  const mod = getSpeechRecognitionModule();
  if (!mod) return false;
  if (typeof mod.start !== 'function' || typeof mod.requestPermissionsAsync !== 'function') {
    return false;
  }
  if (typeof mod.isRecognitionAvailable === 'function') {
    try {
      return Boolean(mod.isRecognitionAvailable());
    } catch {
      return false;
    }
  }
  return true;
}

export async function requestSpeechPermissions() {
  const mod = getSpeechRecognitionModule();
  if (!mod || typeof mod.requestPermissionsAsync !== 'function') {
    return { granted: false, reason: 'unavailable' };
  }
  try {
    const res = await mod.requestPermissionsAsync();
    return {
      granted: Boolean(res?.granted),
      status: res?.status,
      reason: res?.granted ? 'ok' : 'denied',
    };
  } catch (err) {
    return { granted: false, reason: err?.message || 'error' };
  }
}

export async function activateVoiceKeepAwake() {
  try {
    await KeepAwake.activateKeepAwakeAsync(KEEP_AWAKE_TAG);
  } catch {
    // non-fatal
  }
}

export function deactivateVoiceKeepAwake() {
  try {
    KeepAwake.deactivateKeepAwake(KEEP_AWAKE_TAG);
  } catch {
    // non-fatal
  }
}

/**
 * Pure two-buffer merge: joins committed SQLite text with live streaming interim phrase.
 */
export function mergeCommittedAndInterim(committedText = '', liveInterimText = '') {
  const base = String(committedText || '').replace(/\s+$/g, '');
  const interim = String(liveInterimText || '').trim();
  if (!interim) return String(committedText || '');
  if (!base) return interim;
  return `${base}\n${interim}`;
}

/**
 * Formats a finalized transcript chunk based on transcription mode ('FULL' | 'HINTS').
 */
export function formatSpokenChunk(chunkText = '', mode = 'FULL') {
  const clean = String(chunkText || '').trim();
  if (!clean) return '';
  if (mode === 'HINTS') {
    return extractKeyHints(clean).join('\n');
  }
  return clean;
}

/**
 * Commits a finalized speech phrase into `committedText` using Tier 1 voiceCleaner + intentParser.
 * Emits `voice.clean` to devBus when enabled.
 */
export function commitFinalChunk(committedText = '', finalTranscript = '', mode = 'FULL') {
  const rawChunk = String(finalTranscript || '').trim();
  if (!rawChunk) return String(committedText || '');
  const parsed = processVoiceTranscript(rawChunk);
  const formatted = formatSpokenChunk(parsed.cleaned || rawChunk, mode);
  if (!formatted) return String(committedText || '');
  const base = String(committedText || '').replace(/\s+$/g, '');
  return base ? `${base}\n${formatted}` : formatted;
}

/**
 * Commits a finalized speech chunk while preserving both raw_text and cleaned_text + parsed intent.
 */
export function commitFinalChunkDetailed(
  prevRaw = '',
  prevCleaned = '',
  finalTranscript = '',
  mode = 'FULL'
) {
  const rawChunk = String(finalTranscript || '').trim();
  if (!rawChunk) {
    return {
      rawText: String(prevRaw || ''),
      cleanedText: String(prevCleaned || ''),
      intent: 'Voice Note',
      dueDate: null,
      dueTime: null,
    };
  }
  const parsed = processVoiceTranscript(rawChunk);
  const rawFormatted = formatSpokenChunk(rawChunk, mode);
  const cleanFormatted = formatSpokenChunk(parsed.cleaned || rawChunk, mode);
  const baseRaw = String(prevRaw || '').replace(/\s+$/g, '');
  const baseClean = String(prevCleaned || '').replace(/\s+$/g, '');
  return {
    rawText: baseRaw ? `${baseRaw}\n${rawFormatted}` : rawFormatted,
    cleanedText: baseClean ? `${baseClean}\n${cleanFormatted}` : cleanFormatted,
    intent: parsed.intent,
    dueDate: parsed.dueDate,
    dueTime: parsed.dueTime,
  };
}

/**
 * Normalizes `expo-speech-recognition` volumechange `value` (-2..10) to 0..1.
 */
export function normalizeSpeechVolume(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= -2) return 0;
  return Math.max(0, Math.min(1, (num + 2) / 12));
}

/**
 * Normalizes `expo-audio` metering dB (-160..0; speech room range ~ -65..-5) to 0..1.
 */
export function normalizeAudioMetering(db) {
  if (db == null) return 0;
  const num = Number(db);
  if (!Number.isFinite(num) || num <= -65) return 0;
  return Math.max(0, Math.min(1, (num + 65) / 60));
}

/**
 * Stateful 5-step continuous dictation controller with Any-Language Auto-Detect
 * and 200ms resilient silence auto-restart loop.
 */
export function createVoiceSessionController() {
  let shouldKeepListening = false;
  let restartTimer = null;
  let currentLang = 'auto';
  let detectedLocaleHint = '';
  let languageSwitchSupported = true;

  const clearRestartTimer = () => {
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const buildStartOptions = (langMode) => {
    const modeKey = String(langMode || currentLang || 'auto').trim();
    const isAuto = !modeKey || modeKey.toLowerCase() === 'auto';

    const androidIntentOptions = {
      EXTRA_PREFER_OFFLINE: false,
      EXTRA_ENABLE_BIASING_DEVICE_CONTEXT: true,
      EXTRA_ENABLE_FORMATTING: 'quality',
      EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 12000,
      EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 10000,
      EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 60000,
    };

    if (isAuto) {
      androidIntentOptions.EXTRA_ENABLE_LANGUAGE_DETECTION = true;
      androidIntentOptions.EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES =
        AUTO_DETECT_ALLOWED_LANGUAGES;
      if (languageSwitchSupported) {
        androidIntentOptions.EXTRA_ENABLE_LANGUAGE_SWITCH = 'high_precision';
        androidIntentOptions.EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES =
          AUTO_DETECT_ALLOWED_LANGUAGES;
      }
    }

    const opts = {
      continuous: true,
      interimResults: true,
      addsPunctuation: true,
      maxAlternatives: 3,
      requiresOnDeviceRecognition: false,
      androidAudioFocus: true,
      iosVoiceProcessingEnabled: true,
      androidIntentOptions,
      volumeChangeEventOptions: {
        enabled: true,
        intervalMillis: 100,
      },
    };

    // Always supply a concrete starting locale so Samsung / Android recognizers never fail silently
    if (!isAuto) {
      opts.lang = modeKey;
    } else {
      opts.lang = detectedLocaleHint || 'en-IN';
    }

    return opts;
  };

  const launchNativeRecognizer = (langMode) => {
    const mod = getSpeechRecognitionModule();
    if (!mod || !isNativeSpeechAvailable()) {
      return false;
    }
    mod.start(buildStartOptions(langMode));
    return true;
  };

  const scheduleAutoRestart = (onError) => {
    clearRestartTimer();
    if (!shouldKeepListening) return;
    restartTimer = setTimeout(() => {
      if (!shouldKeepListening) return;
      try {
        launchNativeRecognizer(currentLang);
      } catch (err) {
        shouldKeepListening = false;
        deactivateVoiceKeepAwake();
        onError?.(err?.message || 'Could not restart speech recognition');
      }
    }, RESTART_DEBOUNCE_MS);
  };

  return {
    isActive: () => shouldKeepListening,
    getLanguageMode: () => currentLang,

    async start({ lang = 'auto', micProfile = 'auto' } = {}) {
      currentLang = lang || 'auto';
      if (currentLang !== 'auto') {
        detectedLocaleHint = '';
      }
      clearRestartTimer();
      const mod = getSpeechRecognitionModule();
      if (!mod || !isNativeSpeechAvailable()) {
        return { started: false, nativeSpeech: false, route: 'default' };
      }
      // Route Android communication mic (AirPods/BT SCO or far-field room AEC/NS/AGC)
      const routing = await enableVoiceMicRouting(micProfile);
      // Give Bluetooth SCO/BLE headsets a moment to lock the audio pipe before starting STT
      if (routing?.route === 'bluetooth') {
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
      await activateVoiceKeepAwake();
      shouldKeepListening = true;
      launchNativeRecognizer(currentLang);
      return { started: true, nativeSpeech: true, route: routing?.route || 'default' };
    },

    async switchLanguage(nextLang = 'auto') {
      currentLang = nextLang || 'auto';
      detectedLocaleHint = '';
      if (!shouldKeepListening) return;
      clearRestartTimer();
      const mod = getSpeechRecognitionModule();
      if (mod && typeof mod.stop === 'function') {
        try {
          mod.stop();
        } catch {
          // auto-restart loop in 'end' listener will relaunch with `currentLang`
        }
      }
    },

    async stop() {
      shouldKeepListening = false;
      clearRestartTimer();
      const mod = getSpeechRecognitionModule();
      if (mod && typeof mod.stop === 'function') {
        try {
          mod.stop();
        } catch {
          // ignore if already stopped
        }
      }
      await disableVoiceMicRouting();
      deactivateVoiceKeepAwake();
    },

    attachListeners({
      onListeningChange,
      onVolumeChange,
      onInterim,
      onFinal,
      onLanguageDetected,
      onError,
    } = {}) {
      const mod = getSpeechRecognitionModule();
      if (!mod || typeof mod.addListener !== 'function') {
        return () => {};
      }

      const subs = [
        mod.addListener('start', () => {
          onListeningChange?.(true);
        }),
        mod.addListener('volumechange', (event) => {
          onVolumeChange?.(normalizeSpeechVolume(event?.value));
        }),
        mod.addListener('languagedetection', (event) => {
          const detected = String(event?.detectedLanguage || '').trim();
          if (!detected) return;
          if (currentLang === 'auto' && Number(event?.confidence || 0) >= 0.5) {
            detectedLocaleHint = detected;
          }
          onLanguageDetected?.(detected);
        }),
        mod.addListener('result', (event) => {
          const transcript = pickBestTranscript(event?.results);
          if (!transcript) return;
          if (event?.isFinal) {
            onFinal?.(transcript);
          } else {
            onInterim?.(transcript);
          }
        }),
        mod.addListener('error', (event) => {
          const code = event?.error;
          if (code === 'aborted') return;
          if (
            code === 'no-speech' ||
            code === 'speech-timeout' ||
            code === 'audio-capture' ||
            code === 'busy' ||
            code === 'network'
          ) {
            // Keep multi-language / multi-speaker session alive across pauses & brief hiccups
            if (shouldKeepListening) {
              scheduleAutoRestart(onError);
            }
            return;
          }
          if (code === 'language-not-supported') {
            if (languageSwitchSupported && currentLang === 'auto') {
              languageSwitchSupported = false;
              detectedLocaleHint = '';
              if (shouldKeepListening) scheduleAutoRestart(onError);
              return;
            }
            if (currentLang === 'auto' && detectedLocaleHint) {
              detectedLocaleHint = '';
              if (shouldKeepListening) scheduleAutoRestart(onError);
              return;
            }
          }
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            shouldKeepListening = false;
            clearRestartTimer();
            onListeningChange?.(false);
            onVolumeChange?.(0);
            deactivateVoiceKeepAwake();
            onError?.('Microphone or speech recognition permission denied.');
            return;
          }
          shouldKeepListening = false;
          clearRestartTimer();
          onListeningChange?.(false);
          onVolumeChange?.(0);
          deactivateVoiceKeepAwake();
          onError?.(event?.message || 'Speech recognition paused.');
        }),
        mod.addListener('end', () => {
          if (shouldKeepListening) {
            // 200ms debounced auto-restart loop so pauses never drop dictation
            scheduleAutoRestart(onError);
            return;
          }
          onListeningChange?.(false);
          onVolumeChange?.(0);
          deactivateVoiceKeepAwake();
        }),
      ];

      return () => {
        shouldKeepListening = false;
        clearRestartTimer();
        disableVoiceMicRouting().catch(() => {});
        subs.forEach((sub) => {
          try {
            sub?.remove?.();
          } catch {
            // ignore
          }
        });
      };
    },
  };
}

/**
 * Optional AI Voice Backend Hooks (Zero UI rewrite when connecting Python backend,
 * e.g., VibeVoice / SpeechT5, via `cloudConfig.endpointUrl`).
 */
export async function transcribeViaCustomServer({ audioUri, cloudConfig, lang = 'auto' } = {}) {
  const cfg = normalizeCloudConfig(cloudConfig);
  if (!cfg.endpointUrl || !/^https?:\/\//i.test(cfg.endpointUrl)) {
    return { ok: false, reason: 'not_configured', text: '' };
  }
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (cfg.authToken) headers.Authorization = `Bearer ${cfg.authToken}`;
    const res = await fetch(`${cfg.endpointUrl}/voice/transcribe`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ audioUri, lang }),
    });
    if (!res.ok) {
      return { ok: false, reason: `http_${res.status}`, text: '' };
    }
    const data = await res.json();
    return { ok: true, text: String(data?.text || '').trim() };
  } catch (err) {
    return { ok: false, reason: err?.message || 'network_error', text: '' };
  }
}

export async function generateAudioSummaryViaServer({ text, cloudConfig, mode = 'HINTS' } = {}) {
  const cfg = normalizeCloudConfig(cloudConfig);
  if (!cfg.endpointUrl || !/^https?:\/\//i.test(cfg.endpointUrl)) {
    return { ok: false, reason: 'not_configured', summary: '' };
  }
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (cfg.authToken) headers.Authorization = `Bearer ${cfg.authToken}`;
    const res = await fetch(`${cfg.endpointUrl}/voice/summarize`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: String(text || ''), mode }),
    });
    if (!res.ok) {
      return { ok: false, reason: `http_${res.status}`, summary: '' };
    }
    const data = await res.json();
    return { ok: true, summary: String(data?.summary || '').trim() };
  } catch (err) {
    return { ok: false, reason: err?.message || 'network_error', summary: '' };
  }
}
