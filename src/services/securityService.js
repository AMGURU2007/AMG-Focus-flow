import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const LOCK_FLAG_KEY = 'amg_focus_flow_lock_enabled';
const USER_PHONE_KEY = 'amg_focus_flow_user_phone';
const DEV_USERNAME_KEY = 'amg_focus_flow_dev_username';

export async function saveDevUsernameSecure(username) {
  try {
    await SecureStore.setItemAsync(DEV_USERNAME_KEY, String(username || '').trim());
    return true;
  } catch {
    return false;
  }
}

export async function saveUserPhoneSecure(phone) {
  try {
    await SecureStore.setItemAsync(USER_PHONE_KEY, String(phone || '').trim());
    return true;
  } catch {
    return false;
  }
}

export async function getUserPhoneSecure() {
  try {
    return await SecureStore.getItemAsync(USER_PHONE_KEY);
  } catch {
    return null;
  }
}

export async function isBiometricAvailable() {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    return Boolean(hasHardware && isEnrolled);
  } catch {
    return false;
  }
}

export async function authenticateUser(promptMessage = 'Unlock AMG Focus Flow') {
  try {
    const available = await isBiometricAvailable();
    if (!available) {
      return { success: true, skipped: true };
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancel',
      fallbackLabel: 'Use Passcode',
      disableDeviceFallback: false,
    });
    return { success: Boolean(result.success), error: result.error };
  } catch (err) {
    return { success: false, error: err?.message };
  }
}

export async function persistSecureLockFlag(enabled) {
  try {
    await SecureStore.setItemAsync(LOCK_FLAG_KEY, enabled ? 'true' : 'false');
    return true;
  } catch {
    return false;
  }
}
