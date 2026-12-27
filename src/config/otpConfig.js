/**
 * Free Tier External Service Configuration (Optional)
 *
 * 1. EmailJS (Free tier: 200 emails/month) — https://www.emailjs.com/
 *    Create a service + email template expecting variables:
 *      {{to_email}}, {{otp_code}}, {{purpose}}, {{expires_in}}
 *    Fill in the 3 keys below to send real 6-digit OTP emails.
 *    When left empty, otpService gracefully falls back to local Dev Preview OTP.
 *
 * 2. Supabase Free Tier (Optional cross-device User Registry sync)
 *    Create table `app_users` with columns:
 *      device_id (text PK), name (text), masked_phone (text),
 *      masked_email (text), country (text), state (text),
 *      device_name (text), os_info (text), last_active_ts (bigint)
 *    Fill in url & anonKey below to enable multi-device developer visibility.
 */

export const EMAILJS_CONFIG = {
  serviceId: '',
  templateId: '',
  publicKey: '',
};

export const SUPABASE_CONFIG = {
  url: '',
  anonKey: '',
};

export function isEmailJsConfigured() {
  return Boolean(
    EMAILJS_CONFIG.serviceId.trim() &&
      EMAILJS_CONFIG.templateId.trim() &&
      EMAILJS_CONFIG.publicKey.trim()
  );
}

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_CONFIG.url.trim() && SUPABASE_CONFIG.anonKey.trim());
}
