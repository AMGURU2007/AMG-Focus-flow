/**
 * devBus — zero-cost dev event bus (§3.2).
 * When disabled, emit() is a single boolean check (no allocations).
 */
let enabled = false;
const buf = [];
const subs = new Set();
const MAX = 60;

export const devBus = {
  setEnabled(v) {
    enabled = !!v;
    if (!v) buf.length = 0;
  },
  isEnabled: () => enabled,
  emit(ch, data) {
    if (!enabled) return;
    const evt = { t: Date.now(), ch, data };
    buf.push(evt);
    if (buf.length > MAX) buf.shift();
    if (__DEV__) console.log(`[DEV] ${ch} ${safeJson(data)}`);
    subs.forEach((f) => {
      try {
        f(ch, data);
      } catch {
        // subscriber errors must never break app logic
      }
    });
  },
  subscribe(f) {
    subs.add(f);
    return () => subs.delete(f);
  },
  snapshot: () => buf.slice(),
  clear() {
    buf.length = 0;
  },
};

function safeJson(data) {
  try {
    return JSON.stringify(data);
  } catch {
    return String(data);
  }
}

export default devBus;
