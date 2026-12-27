import * as Crypto from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import { EMAILJS_CONFIG, isEmailJsConfigured } from '../config/otpConfig';
import { ensureNotificationChannel, requestNotificationPermissions } from './notificationService';

/**
 * 100% Free Developer Email OTP Service (Zero paid SMS dependencies).
 * Sends via EmailJS free tier when configured in `src/config/otpConfig.js`,
 * and falls back to a local device notification for testing in Expo Go.
 */

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_ATTEMPTS = 3;

const challenges = new Map();

function normalizeEmailKey(email) {
  return `email:${String(email || '').trim().toLowerCase()}`;
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim().toLowerCase());
}

async function generate6DigitOtp() {
  try {
    const bytes = await Crypto.getRandomBytesAsync(4);
    const num = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
    return String(100000 + (num % 900000));
  } catch {
    return String(Math.floor(100000 + Math.random() * 900000));
  }
}

async function deliverLocalOtpNotification(title, body) {
  try {
    const perm = await requestNotificationPermissions();
    if (!perm.granted) return false;
    await ensureNotificationChannel();
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendEmailOtp(email, purpose = 'Developer Verification') {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const key = normalizeEmailKey(cleanEmail);
  const code = await generate6DigitOtp();
  const expiresAt = Date.now() + OTP_TTL_MS;
  const nextResendAt = Date.now() + RESEND_COOLDOWN_MS;
  challenges.set(key, { code, expiresAt, nextResendAt, attempts: 0, locked: false });

  if (isEmailJsConfigured()) {
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: EMAILJS_CONFIG.serviceId,
          template_id: EMAILJS_CONFIG.templateId,
          user_id: EMAILJS_CONFIG.publicKey,
          template_params: {
            to_email: cleanEmail,
            otp_code: code,
            purpose,
            expires_in: '5 minutes',
          },
        }),
      });
      if (!res.ok) {
        throw new Error(`EmailJS error (${res.status})`);
      }
      return {
        sent: true,
        mode: 'emailjs',
        expiresAt,
        nextResendAt,
        message: `A 6-digit OTP was sent to ${cleanEmail}.`,
      };
    } catch {
      // Graceful local notification fallback for offline / Expo Go testing
    }
  }

  const notified = await deliverLocalOtpNotification(
    'Developer Email OTP',
    `Developer Email OTP for ${cleanEmail}: ${code}`
  );

  return {
    sent: true,
    mode: notified ? 'local_notification' : 'dev_preview',
    previewCode: code,
    expiresAt,
    nextResendAt,
    message: notified
      ? `Free test Email OTP delivered to your notification shade for ${cleanEmail}.`
      : `Notifications muted — tap helper below to view test OTP for ${cleanEmail}.`,
  };
}

export function verifyEmailOtp(email, enteredCode) {
  const key = normalizeEmailKey(email);
  const record = challenges.get(key);
  if (!record) {
    return { valid: false, reason: 'No active OTP found. Request a new code.' };
  }
  if (record.locked || record.attempts >= MAX_ATTEMPTS) {
    return { valid: false, locked: true, reason: 'Too many failed attempts. Request a new OTP.' };
  }
  if (Date.now() > record.expiresAt) {
    challenges.delete(key);
    return { valid: false, expired: true, reason: 'OTP expired (5 min limit). Request a new code.' };
  }
  if (String(enteredCode || '').trim() === record.code) {
    challenges.delete(key);
    return { valid: true };
  }
  record.attempts += 1;
  const remaining = Math.max(0, MAX_ATTEMPTS - record.attempts);
  if (remaining === 0) {
    record.locked = true;
    return { valid: false, locked: true, remaining: 0, reason: 'OTP locked after 3 failed attempts. Request a new OTP.' };
  }
  return {
    valid: false,
    remaining,
    reason: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
  };
}

export function clearOtp(email) {
  challenges.delete(normalizeEmailKey(email));
}
