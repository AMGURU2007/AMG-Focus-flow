/**
 * Pure state machine for the rotating hidden Developer Portal trigger (Phase 1.10).
 * No React Native imports so it is directly unit-testable in Node.
 *
 * All 4 stages require a STRICT continuous 3-second (3000ms) long press:
 *   Stage 1 -> App Logo Icon
 *   Stage 2 -> App Name text ("AMG Focus Flow")
 *   Stage 3 -> Invisible 60x60dp hotspot ~1 finger gap (28dp) RIGHT of icon
 *   Stage 4 -> Invisible 60x60dp hotspot ~1 finger gap (28dp) LEFT of icon
 *
 * Missing / timing out / failing Stage 4 triggers a 24-hour lockout.
 */

export const TRIGGER_STEPS = [1, 2, 3, 4];
export const HOLD_DURATION_MS = 3000;
export const AUTO_CLOSE_MS = 3000;
export const LOCKOUT_MS = 24 * 60 * 60 * 1000; // Exact 24 hours (86,400,000 ms)

export function normalizeTriggerStep(step) {
  const n = Number(step);
  if (n >= 1 && n <= 4) return Math.floor(n);
  return 1;
}

export function isLockedOut(lockoutUntil, now = Date.now()) {
  return Number(lockoutUntil || 0) > Number(now);
}

export function getRemainingLockoutSeconds(lockoutUntil, now = Date.now()) {
  const diff = Number(lockoutUntil || 0) - Number(now);
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

/**
 * Automatically resets back to Stage 1 once a 24-hour lockout expires.
 */
export function resolveLockoutState(currentStep, lockoutUntil, now = Date.now()) {
  const lockTs = Number(lockoutUntil || 0);
  if (lockTs > 0 && Number(now) >= lockTs) {
    return {
      expired: true,
      locked: false,
      nextStep: 1,
      lockoutUntil: 0,
    };
  }
  return {
    expired: false,
    locked: lockTs > Number(now),
    nextStep: normalizeTriggerStep(currentStep),
    lockoutUntil: lockTs,
  };
}

export function advanceTriggerOnTimeoutOrFail(currentStep, now = Date.now()) {
  const step = normalizeTriggerStep(currentStep);
  if (step < 4) {
    return {
      nextStep: step + 1,
      lockoutUntil: 0,
      locked: false,
    };
  }
  return {
    nextStep: 1,
    lockoutUntil: Number(now) + LOCKOUT_MS,
    locked: true,
  };
}
