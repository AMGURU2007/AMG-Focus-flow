/**
 * On-Device Smart Key-Hint Extractor (Pure JS, zero network/cloud AI)
 * Filters spoken meeting input into concise bullet points keeping:
 *   - Action items (need to, must, will, todo, deadline, submit, send, review, build, fix, call, schedule)
 *   - Decisions (decided, agreed, approved, confirmed, final, concluded)
 *   - Numbers, metrics, budgets, dates, and times
 */

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|like,?\s+you\s+know|you\s+know|basically|actually|literally|sort\s+of|kind\s+of|i\s+mean)\b/gi;

const SIGNAL_PATTERNS = [
  /\b(need\s+to|must|should|have\s+to|will|going\s+to|todo|to-do|action|task|assign|follow\s*up)\b/i,
  /\b(deadline|due|submit|send|deliver|launch|ship|complete|finish|review|check|test|build|fix|call|meet|schedule|prepare|update|finalize)\b/i,
  /\b(decided|agreed|approved|confirmed|conclusion|final|selected|chosen|important|key\s+point|remember|note\s+that|priority|urgent|critical)\b/i,
  /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next\s+week|next\s+month|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}:\d{2}|\d+\s*(am|pm|%|hrs?|hours?|mins?|minutes?|days?|rs|₹|\$|usd|inr|k|m))\b/i,
  /\b\d+([.,]\d+)?\b/,
];

function cleanSentence(s) {
  return String(s || '')
    .replace(FILLER_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,;:\s-]+|[,;:\s]+$/g, '')
    .trim();
}

export function extractKeyHints(rawText = '') {
  const cleanedRaw = String(rawText || '').trim();
  if (!cleanedRaw) return [];

  const segments = cleanedRaw
    .split(/[\n.!?]+/)
    .map(cleanSentence)
    .filter((s) => s.length >= 6);

  if (segments.length === 0) return [];

  const scored = segments.map((seg) => {
    let score = 0;
    SIGNAL_PATTERNS.forEach((re) => {
      if (re.test(seg)) score += 1;
    });
    if (seg.includes(':')) score += 1;
    return { seg, score };
  });

  const hits = scored.filter((item) => item.score > 0).map((item) => `• ${item.seg}`);
  if (hits.length > 0) return hits;

  // If no explicit keyword matched, keep the shortest crisp takeaway sentence
  const fallback = segments[0];
  return [`• ${fallback}`];
}
