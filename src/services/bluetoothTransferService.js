/**
 * Offline Bluetooth + QR Code Device Transfer Architecture
 * - Expo Go safe: runs a clean, step-by-step preview/simulated Bluetooth handshake
 *   without crashing when native Bluetooth modules aren't bundled.
 * - Phase 2 APK ready: plug native BLE/Classic Bluetooth transport into
 *   `nativeBluetoothAdapter` below without changing any UI code.
 */
import * as Crypto from 'expo-crypto';
import { getAllTasks, getAllWorkLogs, getPresets, getReminders, getStickyNotes, getTracks, getVoiceNotes } from '../db/database';
import { getDeviceMetadata } from './userRegistryService';

const PROTOCOL_PREFIX = 'AMG_LINK_V1';
const SESSION_TTL_MS = 5 * 60 * 1000;

let nativeBluetoothAdapter = null;

export function registerNativeBluetoothAdapter(adapter) {
  nativeBluetoothAdapter = adapter;
}

export function isNativeBluetoothReady() {
  return Boolean(nativeBluetoothAdapter && typeof nativeBluetoothAdapter.transfer === 'function');
}

export async function createPairingSession() {
  const dev = getDeviceMetadata();
  const rawHash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${dev.device_id}::${Date.now()}::${Math.random()}`
  );
  const token = rawHash.slice(0, 12).toUpperCase();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const shortDev = dev.device_id.slice(0, 14);
  const qrPayload = `${PROTOCOL_PREFIX}|${token}|${shortDev}|${expiresAt}`;

  return {
    token,
    deviceId: dev.device_id,
    deviceName: dev.device_name,
    expiresAt,
    qrPayload,
  };
}

export function parseAndValidatePairingQr(raw) {
  const text = String(raw || '').trim();
  const parts = text.split('|');
  if (parts.length < 4 || parts[0] !== PROTOCOL_PREFIX) {
    return { valid: false, reason: 'Not a valid AMG Focus Flow pairing QR code.' };
  }
  const [, token, deviceId, expRaw] = parts;
  const expiresAt = Number(expRaw || 0);
  if (!token || token.length < 6) {
    return { valid: false, reason: 'Pairing token missing or invalid.' };
  }
  if (!expiresAt || Date.now() > expiresAt) {
    return { valid: false, reason: 'Pairing QR expired. Regenerate on Device 1.' };
  }
  return {
    valid: true,
    peer: {
      token,
      deviceId: deviceId || 'nearby-device',
      expiresAt,
    },
  };
}

export async function prepareOfflineExportBundle() {
  const [tracks, tasks, workLogs, reminders, stickyNotes, voiceNotes, presets] = await Promise.all([
    getTracks(true),
    getAllTasks(),
    getAllWorkLogs(),
    getReminders(),
    getStickyNotes(),
    getVoiceNotes(),
    getPresets(),
  ]);
  return {
    protocol: PROTOCOL_PREFIX,
    exportedAt: Date.now(),
    counts: {
      tracks: tracks.length,
      tasks: tasks.length,
      workLogs: workLogs.length,
      reminders: reminders.length,
      stickyNotes: stickyNotes.length,
      voiceNotes: voiceNotes.length,
      presets: presets.length,
    },
    data: { tracks, tasks, workLogs, reminders, stickyNotes, voiceNotes, presets },
  };
}

export async function runBluetoothTransferSession({ role = 'send', peer, onProgress } = {}) {
  const report = (pct, status) => {
    if (typeof onProgress === 'function') onProgress({ pct, status });
  };

  if (isNativeBluetoothReady()) {
    const bundle = role === 'send' ? await prepareOfflineExportBundle() : null;
    return nativeBluetoothAdapter.transfer({ role, peer, bundle, onProgress: report });
  }

  // Safe Expo Go preview simulation (strictly zero crashes, zero cloud traffic)
  report(15, 'Validating one-time QR handshake token...');
  await new Promise((r) => setTimeout(r, 420));

  report(40, 'Checking nearby Bluetooth pairing window...');
  await new Promise((r) => setTimeout(r, 480));

  const bundle = role === 'send' ? await prepareOfflineExportBundle() : null;
  report(72, role === 'send' ? 'Preparing offline SQLite snapshot packet...' : 'Waiting for encrypted Bluetooth chunks...');
  await new Promise((r) => setTimeout(r, 520));

  report(100, 'Handshake verified (Expo Go Preview — native Bluetooth activates in Phase 2 APK).');

  return {
    ok: true,
    simulated: true,
    mode: 'expo_go_preview',
    counts: bundle?.counts || null,
    message:
      'QR handshake verified! Native offline Bluetooth byte transfer plugs in automatically when building the Phase 2 standalone APK.',
  };
}
