/**
 * Tier 1 Pure-JS Self-Correcting Voice Cleaner (<5 ms, zero network, Unicode-safe).
 * Preserves Tamil (\u0B80-\u0BFF), Hindi/Devanagari (\u0900-\u097F), and Tanglish without mangling.
 */

const DAY_WORDS = {
  today: 0,
  tonight: 0,
  tmrw: 1,
  tmr: 1,
  '2mrw': 1,
  tomorrow: 1,
  naalaiku: 1,
  naalai: 1,
  'நாளை': 1,
  'நாளைக்கு': 1,
  'இன்று': 0,
  'आज': 0,
  'कल': 1,
};

const WEEKDAYS = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

// Unicode-safe boundary helpers (never use ASCII \b around Tamil / Hindi scripts)
const L = '(?:^|[\\s,.;:!?()\\-])';
const R = '(?=$|[\\s,.;:!?()\\-])';

const FILLER_MULTI_RE = new RegExp(
  `${L}(?:you\\s+know|i\\s+mean|sort\\s+of|kind\\s+of|basically|literally|actually\\s+like|like\\s+um+|like\\s+uh+)${R}`,
  'giu'
);
const FILLER_SINGLE_RE = new RegExp(
  `${L}(?:um+|uh+|uhh+|erm+|hmm+|hm+|ah+h?)${R}`,
  'giu'
);
const FILLER_COMMA_LIKE_RE = /,\s*like\s*,/giu;

const FULL_RESET_RE = new RegExp(
  `(?:${L})(?:scratch\\s+that|cancel\\s+that|forget\\s+that|never\\s+mind|nevermind)(?:[\\s,.;:!\\-]+|$)`,
  'giu'
);

const CORRECTION_CUE_RE = new RegExp(
  `(?:,\\s*|\\s+)(?:no[,\\s]+wait|wait[,\\s]+no|no[,\\s]+i\\s+mean|sorry[,\\s]+i\\s+meant|i\\s+meant|actually[,\\s]+no|no[,\\s]+actually|wait|actually|sorry)(?:,\\s*|\\s+)`,
  'iu'
);

const TIME_TOKEN_RE = /(?:at\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|am|pm)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/iu;
const REL_DATE_TOKEN_RE = new RegExp(
  `${L}(today|tonight|tomorrow|tmrw|tmr|2mrw|naalaiku|naalai|நாளைக்கு|நாளை|இன்று|आज|कल|sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thurs|fri|sat)${R}`,
  'iu'
);

const TEMPORAL_ONLY_RE = new RegExp(
  `^(?:(?:at|on|by|for)\\s+)?(?:(?:today|tonight|tomorrow|tmrw|tmr|2mrw|naalaiku|naalai|நாளைக்கு|நாளை|இன்று|आज|कल|sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thurs|fri|sat|morning|afternoon|evening|night)\\s*)*(?:\\d{1,2}(?::\\d{2})?\\s*(?:a\\.?m\\.?|p\\.?m\\.?|am|pm)?|[01]?\\d:[0-5]\\d)?$`,
  'iu'
);

const REMINDER_PREFIX_RE = /^(?:(?:please|hey|ok|okay)[,\s]+)?(?:remind\s+me(?:\s+to)?|set\s+(?:a\s+)?reminder(?:\s+(?:to|for))?|don'?t\s+forget\s+to|note\s+to\s+self[:\s]+)\s*/iu;

const PREP_START_RE = /^(to|at|on|for|with|in|by)\s+/iu;

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatYMD(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function normalizeShorthands(text) {
  return text
    .replace(new RegExp(`${L}(?:tmrw|tmr|2mrw)${R}`, 'giu'), (m) =>
      m.replace(/(?:tmrw|tmr|2mrw)/iu, 'tomorrow')
    )
    .replace(/\b(\d+)\s*mins\b/giu, '$1 min')
    .replace(/\b(\d{1,2})\s*(a\.m\.|p\.m\.)\b/giu, (_, h, ap) =>
      `${h} ${ap.replace(/\./g, '').toLowerCase()}`
    )
    .replace(/\b(\d{1,2}(?::\d{2})?)\s*(am|pm)\b/giu, (_, t, ap) => `${t} ${ap.toUpperCase()}`);
}

function tidySpacing(text) {
  return String(text || '')
    .replace(/\s*,\s*,\s*/g, ', ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])(?=[^\s\d])/g, '$1 ')
    .replace(/^\s*[,.;:\-]+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isTemporalPhrase(s) {
  const clean = String(s || '').trim().replace(/[.!?]+$/, '');
  if (!clean) return false;
  return TEMPORAL_ONLY_RE.test(clean) && (TIME_TOKEN_RE.test(clean) || REL_DATE_TOKEN_RE.test(clean));
}

function replaceLastSpan(before, after, cueText) {
  const b = tidySpacing(before);
  const a = tidySpacing(after);
  if (!a) return b;
  if (!b) return a;

  const isBareSoftCue = /^(?:actually|sorry)$/iu.test(cueText.trim());
  const afterIsTemporal = isTemporalPhrase(a);

  // Case 1: Time / Day correction (e.g. "meeting at 4 PM no wait 5:30 PM", "submit tomorrow actually Friday")
  if (afterIsTemporal) {
    const bareAfter = a.replace(/^(?:at|on|by)\s+/iu, '');
    const afterHasTime = TIME_TOKEN_RE.test(bareAfter);
    const afterHasDay = REL_DATE_TOKEN_RE.test(bareAfter);

    if (afterHasTime && TIME_TOKEN_RE.test(b)) {
      const m = b.match(new RegExp(`(.*?)(?:(?:at|by)\\s+)?(?:\\d{1,2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)|[01]?\\d:[0-5]\\d)([^]*)$`, 'iu'));
      if (m) {
        const prefix = m[1];
        const useAt = /\bat\s*$/iu.test(prefix) || !/\b(?:at|by)\s+$/iu.test(prefix);
        const keepPre = /\b(?:at|by)\s+$/iu.test(prefix) ? '' : (/\bat\s+/iu.test(a) || useAt ? 'at ' : '');
        const cleanPrefix = prefix.replace(/\s+$/u, '');
        const tail = tidySpacing(m[2] || '');
        // Check if original had "at " right before time
        const hadAt = new RegExp(`(?:at|by)\\s+(?:\\d{1,2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)|[01]?\\d:[0-5]\\d)`, 'iu').test(b);
        const replacement = hadAt && !/^(?:at|by)\s+/iu.test(a) ? `at ${bareAfter}` : (hadAt ? a : (keepPre ? a : bareAfter));
        return tidySpacing(`${cleanPrefix} ${replacement}${tail ? ` ${tail}` : ''}`);
      }
    }
    if (afterHasDay && REL_DATE_TOKEN_RE.test(b)) {
      const allDays = /(today|tonight|tomorrow|tmrw|tmr|2mrw|naalaiku|naalai|நாளைக்கு|நாளை|இன்று|आज|कल|sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thurs|fri|sat)/giu;
      let lastMatch = null;
      let mm;
      while ((mm = allDays.exec(b)) !== null) lastMatch = mm;
      if (lastMatch) {
        const prefix = b.slice(0, lastMatch.index);
        const tail = b.slice(lastMatch.index + lastMatch[0].length);
        return tidySpacing(`${prefix}${bareAfter}${tail}`);
      }
    }
    // If bare "actually" with a temporal word that doesn't replace anything, leave normal text alone
    if (isBareSoftCue) {
      return tidySpacing(`${b} ${a}`);
    }
  }

  // Case 2: Preposition-matched correction ("email to Priya no I mean to Karthik")
  const prepMatch = a.match(PREP_START_RE);
  if (prepMatch) {
    const prep = prepMatch[1].toLowerCase();
    const earlierRe = new RegExp(`(?:^|\\s)(${prep}\\s+[^,.;!?]+)$`, 'iu');
    const em = b.match(earlierRe);
    if (em) {
      const cutIdx = b.lastIndexOf(em[1]);
      return tidySpacing(`${b.slice(0, cutIdx)} ${a}`);
    }
  }

  // Case 3: Preserve reminder prefix if present ("remind me to call Raj, no wait call Arun")
  const remPrefixMatch = b.match(REMINDER_PREFIX_RE);
  if (remPrefixMatch && remPrefixMatch[0].trim().length < b.length) {
    const prefix = remPrefixMatch[0];
    const hasOwnPrefix = REMINDER_PREFIX_RE.test(a);
    return tidySpacing(hasOwnPrefix ? a : `${prefix}${a}`);
  }

  // Case 4: If bare "actually" without clear replacement pattern, don't erase a whole sentence
  if (isBareSoftCue && b.split(/\s+/).length > 5 && a.split(/\s+/).length > 4) {
    return tidySpacing(`${b} ${a}`);
  }

  // Default: replace trailing clause or entire short phrase
  const lastBreak = Math.max(b.lastIndexOf('. '), b.lastIndexOf('! '), b.lastIndexOf('? '));
  if (lastBreak >= 0) {
    return tidySpacing(`${b.slice(0, lastBreak + 1)} ${a}`);
  }
  return a;
}

function resolveSelfCorrections(text) {
  let out = String(text || '');
  let hadCorrection = false;

  // Step A: Full-reset cues ("scratch that", "cancel that", "never mind")
  if (FULL_RESET_RE.test(out)) {
    hadCorrection = true;
    const parts = out.split(FULL_RESET_RE);
    out = tidySpacing(parts[parts.length - 1] || '');
  }

  // Step B: Inline replacement cues (iterate up to 3 chained corrections)
  for (let pass = 0; pass < 3; pass += 1) {
    const match = CORRECTION_CUE_RE.exec(out);
    if (!match) break;
    const before = out.slice(0, match.index);
    const after = out.slice(match.index + match[0].length);
    if (!after.trim()) {
      // Trailing "sorry" / "actually" with nothing after
      out = tidySpacing(before);
      hadCorrection = true;
      break;
    }
    const next = replaceLastSpan(before, after, match[0]);
    if (next === out) break;
    out = next;
    hadCorrection = true;
  }

  return { text: out, hadCorrection };
}

function stripFillers(text) {
  let out = String(text || '');
  const before = out;
  out = out.replace(FILLER_COMMA_LIKE_RE, ', ');
  out = out.replace(FILLER_MULTI_RE, (m) => {
    const lead = /^[\s,.;:!?()\-]/.test(m) ? m[0] : '';
    const trail = /[\s,.;:!?()\-]$/.test(m) ? m[m.length - 1] : '';
    return lead && trail ? ' ' : lead || trail;
  });
  out = out.replace(FILLER_SINGLE_RE, (m) => {
    const lead = /^[\s,.;:!?()\-]/.test(m) ? m[0] : '';
    const trail = /[\s,.;:!?()\-]$/.test(m) ? m[m.length - 1] : '';
    return lead && trail ? ' ' : lead || trail;
  });
  const cleaned = tidySpacing(out);
  return { text: cleaned, hadFillers: cleaned !== tidySpacing(before) };
}

export function extractTemporalInfo(text = '', now = new Date()) {
  const s = String(text || '');
  let dueDate = null;
  let dueTime = null;

  // Relative offset: "in 20 min" / "in 2 hours"
  const relOffset = s.match(/\bin\s+(\d{1,3})\s*(min|mins|minute|minutes|hr|hrs|hour|hours)\b/iu);
  if (relOffset) {
    const amount = Number(relOffset[1]);
    const isHr = /^h/i.test(relOffset[2]);
    const target = new Date(now.getTime() + amount * (isHr ? 3600000 : 60000));
    dueDate = formatYMD(target);
    dueTime = `${pad2(target.getHours())}:${pad2(target.getMinutes())}`;
    return { dueDate, dueTime };
  }

  const dayMatch = s.match(REL_DATE_TOKEN_RE);
  if (dayMatch) {
    const tok = dayMatch[1].toLowerCase();
    if (Object.prototype.hasOwnProperty.call(DAY_WORDS, tok)) {
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + DAY_WORDS[tok]);
      dueDate = formatYMD(target);
    } else if (Object.prototype.hasOwnProperty.call(WEEKDAYS, tok)) {
      const wanted = WEEKDAYS[tok];
      let delta = (wanted - now.getDay() + 7) % 7;
      if (delta === 0) delta = 7;
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta);
      dueDate = formatYMD(target);
    }
  }

  const tm = s.match(TIME_TOKEN_RE);
  if (tm) {
    if (tm[1] !== undefined) {
      let hh = Number(tm[1]);
      const mm = Number(tm[2] || 0);
      const mer = String(tm[3] || '').replace(/\./g, '').toLowerCase();
      if (mer === 'pm' && hh < 12) hh += 12;
      if (mer === 'am' && hh === 12) hh = 0;
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
        dueTime = `${pad2(hh)}:${pad2(mm)}`;
      }
    } else if (tm[4] !== undefined) {
      dueTime = `${pad2(Number(tm[4]))}:${pad2(Number(tm[5]))}`;
    }
  }

  if (dueTime && !dueDate) {
    dueDate = formatYMD(now);
  }

  return { dueDate, dueTime };
}

function capitalizeStart(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  // Only uppercase plain ASCII Latin start; leave Tamil/Hindi/mixed symbols untouched
  if (/^[a-z]/.test(s)) {
    return s[0].toUpperCase() + s.slice(1);
  }
  return s;
}

/**
 * Cleans a raw speech-to-text transcript in pure JS (<5 ms).
 * Preserves Tamil, Tanglish, and Hindi scripts without translating.
 */
export function cleanVoiceTranscript(rawText = '', options = {}) {
  const raw = String(rawText || '').trim();
  if (!raw) {
    return { raw: '', cleaned: '', dueDate: null, dueTime: null, hadCorrection: false, hadFillers: false };
  }
  const now = options.now instanceof Date ? options.now : new Date();
  const normalized = normalizeShorthands(raw);
  const { text: afterCorrections, hadCorrection } = resolveSelfCorrections(normalized);
  const { text: afterFillers, hadFillers } = stripFillers(afterCorrections);
  const finalNormalized = normalizeShorthands(afterFillers);
  const cleaned = capitalizeStart(tidySpacing(finalNormalized));
  const { dueDate, dueTime } = extractTemporalInfo(cleaned, now);

  return {
    raw,
    cleaned,
    dueDate,
    dueTime,
    hadCorrection,
    hadFillers,
  };
}
