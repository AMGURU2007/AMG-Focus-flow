/**
 * On-Demand Speech Translation Service (ZERO idle background data!)
 * - Supports ANY-to-ANY conversion across English, Tamil, Hindi, Telugu, Kannada, Malayalam, Spanish, French.
 * - Uses Unicode script detection to detect spoken language accurately with 0 extra network calls.
 * - Uses MyMemory free REST API (`https://api.mymemory.translated.net/get`) strictly when the user
 *   actively dictates with a target output language selected (and source !== target).
 * - Automatic UTF-8 byte-safe chunking (<= 450 bytes per request) + offline-safe fallback
 *   that ALWAYS preserves the original spoken transcript if offline or quota-limited.
 */

export const VOICE_TRANSLATE_TARGETS = [
  { id: 'none', label: 'Same (No Translate)', short: 'Same' },
  { id: 'ta', label: 'Tamil (தமிழ்)', short: '→ தமிழ்' },
  { id: 'en', label: 'English', short: '→ English' },
  { id: 'hi', label: 'Hindi (हिन्दी)', short: '→ हिन्दी' },
  { id: 'te', label: 'Telugu (తెలుగు)', short: '→ తెలుగు' },
  { id: 'kn', label: 'Kannada (ಕನ್ನಡ)', short: '→ ಕನ್ನಡ' },
  { id: 'ml', label: 'Malayalam (മലയാളം)', short: '→ മലയാളം' },
  { id: 'es', label: 'Spanish', short: '→ Español' },
  { id: 'fr', label: 'French', short: '→ Français' },
];

export const VOICE_MIC_PROFILES = [
  { id: 'auto', label: 'Smart BT / Room', short: 'Smart Mic' },
  { id: 'bluetooth', label: 'AirPods / BT', short: 'AirPods/BT' },
  { id: 'far_field', label: 'Far-Field Call Mic', short: 'Room Mic' },
];

/**
 * Detects ISO 639-1 source code locally by Unicode script range,
 * falling back to recognizer's `detectedLocaleHint` or `'en'`.
 */
export function detectSourceLanguageCode(text = '', detectedLocaleHint = '') {
  const sample = String(text || '');
  if (/[\u0B80-\u0BFF]/.test(sample)) return 'ta';
  if (/[\u0900-\u097F]/.test(sample)) return 'hi';
  if (/[\u0C00-\u0C7F]/.test(sample)) return 'te';
  if (/[\u0C80-\u0CFF]/.test(sample)) return 'kn';
  if (/[\u0D00-\u0D7F]/.test(sample)) return 'ml';

  const hint = String(detectedLocaleHint || '').trim().toLowerCase();
  if (hint.length >= 2) {
    const prefix = hint.split('-')[0];
    if (['en', 'ta', 'hi', 'te', 'kn', 'ml', 'es', 'fr'].includes(prefix)) {
      return prefix;
    }
  }
  return 'en';
}

function splitUtf8SafeChunks(text = '', maxBytes = 420) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const chunks = [];
  let current = '';

  const approxUtf8Bytes = (str) => {
    try {
      return unescape(encodeURIComponent(str)).length;
    } catch {
      return str.length * 3;
    }
  };

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (approxUtf8Bytes(candidate) <= maxBytes) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = w;
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [String(text || '').trim()];
}

async function translateSingleChunk(chunk, srcCode, targetCode, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const langPair = `${srcCode}|${targetCode}`;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      chunk
    )}&langpair=${encodeURIComponent(langPair)}`;
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, text: chunk, reason: `http_${res.status}` };
    }
    const json = await res.json();
    const status = Number(json?.responseStatus || 200);
    const translated = String(json?.responseData?.translatedText || '').trim();
    if (status === 200 && translated && !json?.quotaFinished) {
      return { ok: true, text: translated };
    }
    return {
      ok: false,
      text: chunk,
      reason: json?.quotaFinished ? 'quota_finished' : `api_${status}`,
    };
  } catch (err) {
    return { ok: false, text: chunk, reason: err?.message || 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Translates a spoken transcript chunk on demand.
 * Returns `{ ok, translatedText, sourceLang, targetLang, skipped, offline }`.
 */
export async function translateTranscriptChunk({
  text = '',
  targetLang = 'none',
  detectedLocaleHint = '',
} = {}) {
  const clean = String(text || '').trim();
  const dst = String(targetLang || 'none').trim().toLowerCase();
  if (!clean || !dst || dst === 'none') {
    return { ok: true, translatedText: clean, skipped: true, sourceLang: '', targetLang: dst };
  }

  const src = detectSourceLanguageCode(clean, detectedLocaleHint);
  if (src === dst) {
    return { ok: true, translatedText: clean, skipped: true, sourceLang: src, targetLang: dst };
  }

  const chunks = splitUtf8SafeChunks(clean, 420);
  const translatedParts = [];
  for (const ch of chunks) {
    const out = await translateSingleChunk(ch, src, dst);
    if (!out.ok) {
      return {
        ok: false,
        offline: true,
        reason: out.reason,
        translatedText: clean,
        sourceLang: src,
        targetLang: dst,
      };
    }
    translatedParts.push(out.text);
  }

  return {
    ok: true,
    skipped: false,
    translatedText: translatedParts.join(' ').trim() || clean,
    sourceLang: src,
    targetLang: dst,
  };
}
