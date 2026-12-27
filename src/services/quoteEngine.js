import { QUOTES } from '../data/quotes';
import {
  getQuoteHistory,
  recordQuoteShown,
} from '../db/database';
import { formatDateYYYYMMDD } from './taskWindowEngine';

const SIXTY_FIVE_DAYS_MS = 65 * 24 * 60 * 60 * 1000;

/**
 * 2 fresh quotes per day on a 6–7 hour cycle:
 *   Slot 1 (AM): 05:00 – 11:59
 *   Slot 2 (PM): 12:00 – 04:59 (Evening/Afternoon)
 */
export function getCurrentSlotKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const hour = d.getHours();
  const dateStr = formatDateYYYYMMDD(d);
  if (hour >= 5 && hour < 12) {
    return `${dateStr}:AM`;
  }
  return `${dateStr}:PM`;
}

export async function getActiveNonRepeatingQuote(now = new Date(), forceNew = false) {
  const slotKey = getCurrentSlotKey(now);
  const nowMs = now instanceof Date ? now.getTime() : Date.now();
  const historyRows = await getQuoteHistory();

  if (!forceNew) {
    const existing = historyRows.find((r) => r.slot_key === slotKey);
    if (existing) {
      const found = QUOTES.find((q) => q.id === Number(existing.quote_id));
      if (found) return found;
    }
  }

  // Exclude any quote shown in the past 65 days (2+ months)
  const blockedIds = new Set();
  historyRows.forEach((row) => {
    if (nowMs - Number(row.shown_at || 0) < SIXTY_FIVE_DAYS_MS) {
      blockedIds.add(Number(row.quote_id));
    }
  });

  let candidates = QUOTES.filter((q) => !blockedIds.has(q.id));
  if (candidates.length === 0) {
    // Graceful fallback once all 186 quotes have cycled
    candidates = QUOTES;
  }

  const pick = candidates[Math.floor(Math.random() * candidates.length)] || QUOTES[0];
  await recordQuoteShown(pick.id, slotKey, nowMs);
  return pick;
}
