import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { CLOUD_MODES } from '../config/cloudConfig';
import {
  deleteUserRegistryEntry,
  findPrimaryUserByPhoneHash,
  getUserRegistryEntries,
  upsertUserRegistryEntry,
} from '../db/database';
import { deleteRemoteUser, getCloudConfig, syncNow, syncPendingUsersToSheet } from './cloudSyncService';
import { canDeleteUsers } from './devAuthService';

export async function hashPhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!digits) return '';
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `AMG_PHONE_V1::${digits}`);
}

export function maskPhoneNumber(phone) {
  const str = String(phone || '').trim();
  if (!str) return '—';
  const digits = str.replace(/\D/g, '');
  if (digits.length <= 4) return `••${digits}`;
  const tail = digits.slice(-4);
  const prefix = str.startsWith('+') ? `+${digits.slice(0, Math.max(0, digits.length - 10))} ` : '';
  return `${prefix}••••••${tail}`;
}

export function maskEmail(email) {
  const str = String(email || '').trim();
  if (!str || !str.includes('@')) return '—';
  const [user, domain] = str.split('@');
  if (user.length <= 2) return `${user[0] || '*'}•@${domain}`;
  return `${user[0]}${'•'.repeat(Math.min(5, user.length - 2))}${user[user.length - 1]}@${domain}`;
}

export function getDeviceMetadata() {
  const model =
    Device.deviceName || Device.modelName || (Platform.OS === 'android' ? 'Android Device' : 'iOS Device');
  const osName = Device.osName || (Platform.OS === 'android' ? 'Android' : 'iOS');
  const osVer = Device.osVersion || String(Platform.Version || '');
  const deviceId = `${Platform.OS}-${Device.brand || 'device'}-${Device.modelId || Device.modelName || 'local'}`
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '_');
  return {
    device_id: deviceId,
    device_name: model,
    os_info: `${osName} ${osVer}`.trim(),
  };
}

export async function checkExistingMobileAccount(phone) {
  const phoneHash = await hashPhoneNumber(phone);
  if (!phoneHash) return null;
  return findPrimaryUserByPhoneHash(phoneHash);
}

/**
 * Privacy-scoped user registration: stores ONLY profile & device visibility.
 * Strictly NEVER writes tasks, schedules, or work logs.
 */
export async function registerOrUpdateCurrentUser({
  name,
  phone,
  email = '',
  country = 'India',
  state = 'Tamil Nadu',
  accountType = 'PRIMARY',
}) {
  const dev = getDeviceMetadata();
  const phoneHash = await hashPhoneNumber(phone);
  const suffix = accountType === 'ADD_ON' ? `-addon-${String(name || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}` : '';
  const entry = {
    device_id: `${dev.device_id}${suffix}`,
    name: String(name || '').trim() || 'User',
    masked_phone: String(phone || '').trim() || '—',
    masked_email: maskEmail(email),
    phone_hash: phoneHash,
    account_type: accountType === 'ADD_ON' ? 'ADD_ON' : 'PRIMARY',
    country: country || 'India',
    state: state || 'Tamil Nadu',
    device_name: dev.device_name,
    os_info: dev.os_info,
    last_active_ts: Date.now(),
    sync_status: 'PENDING',
  };

  await upsertUserRegistryEntry(entry);

  // Trigger non-blocking offline-first automatic sync immediately after local save
  syncPendingUsersToSheet(true).catch(() => {});

  return entry;
}

export async function fetchRegisteredUsers() {
  const config = await getCloudConfig();
  if (config.mode !== CLOUD_MODES.LOCAL_ONLY) {
    await syncNow(config).catch(() => {});
  }
  const localRows = await getUserRegistryEntries();
  return { source: config.mode, users: localRows };
}

export async function deleteRegisteredUser(deviceId, actingRole = 'OWNER', phoneNumber = '') {
  if (!canDeleteUsers(actingRole)) {
    throw new Error('Your developer access level (VIEW ONLY) cannot delete users.');
  }
  if (!deviceId) return false;
  await deleteUserRegistryEntry(deviceId);
  // Offline-safe background remote delete via Google Apps Script / Turso
  deleteRemoteUser({ id: deviceId, phone_number: phoneNumber }).catch(() => {});
  return true;
}
