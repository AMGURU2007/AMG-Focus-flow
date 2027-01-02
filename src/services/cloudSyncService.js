/**
 * Offline-First Cloud Sync Engine
 * Supports:
 *  - Google Apps Script Web App (`CUSTOM_SERVER` / `GOOGLE_APPS_SCRIPT`)
 *  - Turso Cloud SQLite HTTP Pipeline
 *  - Local-Only SQLite mode
 *
 * STRICT PRIVACY:
 * Syncs ONLY `user_registry` identity rows (`id`, `username`, `phone_number`,
 * `country_region`, `device`, `account_type`, `created_at`).
 * Personal `tasks`, `tracks`, `work_logs`, `reminders`, `sticky_notes`, and
 * `voice_notes` are NEVER uploaded to any remote URL.
 */
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { devBus } from '../dev/devBus';
import {
  CLOUD_MODES,
  DEFAULT_CLOUD_CONFIG,
  isCloudSyncConfigured,
  isGoogleAppsScriptUrl,
  normalizeCloudConfig,
} from '../config/cloudConfig';
import {
  getAllSettings,
  getPendingDevAccounts,
  getPendingSyncCounts,
  getPendingUserRegistryEntries,
  markDevAccountsSynced,
  markUserRegistrySynced,
  mergeRemoteUserRegistryEntries,
  setSetting,
} from '../db/database';

const CLOUD_TOKEN_KEY = 'amg_cloud_auth_token';

async function readSecureToken() {
  try {
    return (await SecureStore.getItemAsync(CLOUD_TOKEN_KEY)) || '';
  } catch {
    return '';
  }
}

async function writeSecureToken(token) {
  try {
    const clean = String(token || '').trim();
    if (!clean) {
      await SecureStore.deleteItemAsync(CLOUD_TOKEN_KEY).catch(() => {});
    } else {
      await SecureStore.setItemAsync(CLOUD_TOKEN_KEY, clean);
    }
    return true;
  } catch {
    return false;
  }
}

function safeParseJsonText(text = '') {
  const raw = String(text || '').trim();
  if (!raw) return { ok: true, data: {} };
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return {
      ok: false,
      nonJson: true,
      rawSnippet: raw.slice(0, 140),
    };
  }
}

async function appsScriptGet(endpointUrl, action, params = {}) {
  const qs = [`action=${encodeURIComponent(action)}`];
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v) !== '') {
      qs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
  });
  const sep = endpointUrl.includes('?') ? '&' : '?';
  const url = `${endpointUrl}${sep}${qs.join('&')}`;
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    credentials: 'omit',
  });
  const text = await res.text().catch(() => '');
  const parsed = safeParseJsonText(text);
  return { res, parsed };
}

async function appsScriptPost(endpointUrl, payload) {
  const res = await fetch(endpointUrl, {
    method: 'POST',
    redirect: 'follow',
    credentials: 'omit',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload || {}),
  });
  const text = await res.text().catch(() => '');
  const parsed = safeParseJsonText(text);
  return { res, parsed };
}

export function mapLocalUserToCloudPayload(u) {
  const country = String(u.country || 'India').trim();
  const state = String(u.state || '').trim();
  const country_region = state ? `${country} · ${state}` : country;
  const deviceName = String(u.device_name || 'Unknown Device').trim();
  const osInfo = String(u.os_info || '').trim();
  const device = osInfo ? `${deviceName} (${osInfo})` : deviceName;
  const ts = Number(u.last_active_ts) || Date.now();

  return {
    id: String(u.device_id || ''),
    device_id: String(u.device_id || ''),
    username: String(u.name || 'User'),
    phone_number: String(u.masked_phone || '—'),
    country_region,
    device,
    account_type: String(u.account_type || 'PRIMARY'),
    created_at: ts,
    last_active_ts: ts,
  };
}

export function mapCloudRowToLocalEntry(row) {
  const regionStr = String(row.country_region || row.country || 'India');
  const [rawCountry, rawState] = regionStr.split('·').map((s) => s.trim());
  const deviceStr = String(row.device || row.device_name || 'Unknown Device');
  const osMatch = deviceStr.match(/\(([^)]+)\)\s*$/);
  const device_name = osMatch ? deviceStr.replace(osMatch[0], '').trim() : deviceStr;
  const os_info = osMatch ? osMatch[1].trim() : String(row.os_info || '');
  const ts = Number(row.last_active_ts || row.created_at) || Date.now();

  return {
    device_id: String(row.id || row.device_id || ''),
    name: String(row.username || row.name || 'User'),
    masked_phone: String(row.phone_number || row.masked_phone || '—'),
    masked_email: '—',
    phone_hash: '',
    account_type: String(row.account_type || 'PRIMARY'),
    country: rawCountry || 'India',
    state: rawState || String(row.state || ''),
    device_name: device_name || 'Unknown Device',
    os_info,
    last_active_ts: ts,
  };
}

export async function clearStaleCloudAuthToken() {
  try {
    const settings = await getAllSettings();
    if (settings.cloud_token_cleared_v118 === '1') return;
    await SecureStore.deleteItemAsync(CLOUD_TOKEN_KEY).catch(() => {});
    await setSetting('cloud_token_cleared_v118', '1');
  } catch {
    // non-fatal
  }
}

export async function getCloudConfig() {
  await clearStaleCloudAuthToken();
  const settings = await getAllSettings();
  const authToken = await readSecureToken();
  const userOverride = settings.cloud_user_override === '1';

  // Existing installs with empty endpointUrl auto-connect to DEFAULT_CLOUD_CONFIG
  // unless the Owner explicitly overrode/disabled sync at runtime.
  if (!userOverride && !settings.cloud_endpoint_url) {
    return normalizeCloudConfig({
      ...DEFAULT_CLOUD_CONFIG,
      authToken: isGoogleAppsScriptUrl(DEFAULT_CLOUD_CONFIG.endpointUrl) ? '' : authToken,
    });
  }

  const endpointUrl = settings.cloud_endpoint_url || DEFAULT_CLOUD_CONFIG.endpointUrl;
  return normalizeCloudConfig({
    mode: settings.cloud_sync_mode || DEFAULT_CLOUD_CONFIG.mode,
    endpointUrl,
    authToken: isGoogleAppsScriptUrl(endpointUrl) ? '' : authToken,
    allowRuntimeOverride: DEFAULT_CLOUD_CONFIG.allowRuntimeOverride,
  });
}

export async function saveCloudConfig({ mode, endpointUrl, authToken }) {
  const cfg = normalizeCloudConfig({ mode, endpointUrl, authToken });
  await Promise.all([
    setSetting('cloud_sync_mode', cfg.mode),
    setSetting('cloud_endpoint_url', cfg.endpointUrl),
    setSetting('cloud_user_override', '1'),
    writeSecureToken(cfg.authToken),
  ]);
  return cfg;
}

export async function getSyncSummary() {
  const [config, counts, settings] = await Promise.all([
    getCloudConfig(),
    getPendingSyncCounts(),
    getAllSettings(),
  ]);
  return {
    config,
    configured: isCloudSyncConfigured(config),
    ...counts,
    lastSyncTs: Number(settings.cloud_last_sync_ts || 0),
  };
}

export async function checkDeviceOnline(endpointUrl = '') {
  // Google Apps Script Web Apps do not allow HEAD cleanly (returns 405).
  if (isGoogleAppsScriptUrl(endpointUrl)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      await fetch('https://clients3.google.com/generate_204', {
        method: 'HEAD',
        signal: controller.signal,
      });
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const probeUrl =
      endpointUrl && /^https?:\/\//i.test(endpointUrl)
        ? endpointUrl
        : 'https://clients3.google.com/generate_204';
    await fetch(probeUrl, {
      method: 'HEAD',
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function toTursoArg(value) {
  if (value === null || value === undefined) return { type: 'null' };
  if (typeof value === 'number' && Number.isInteger(value)) {
    return { type: 'integer', value: String(value) };
  }
  return { type: 'text', value: String(value) };
}

function parseTursoRows(resultObj) {
  const cols = resultObj?.response?.result?.cols || [];
  const rows = resultObj?.response?.result?.rows || [];
  return rows.map((row) => {
    const obj = {};
    cols.forEach((col, i) => {
      const cell = row[i];
      if (!cell || cell.type === 'null') obj[col.name] = null;
      else if (cell.type === 'integer') obj[col.name] = Number(cell.value);
      else obj[col.name] = cell.value;
    });
    return obj;
  });
}

async function syncWithTurso(config, pendingUsers, pendingDevs) {
  const url = `${config.endpointUrl}/v2/pipeline`;
  const headers = { 'Content-Type': 'application/json' };
  if (config.authToken) {
    headers.Authorization = `Bearer ${config.authToken}`;
  }

  const requests = [
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS user_registry (
          device_id TEXT PRIMARY KEY,
          username TEXT NOT NULL,
          phone_number TEXT NOT NULL,
          country_region TEXT NOT NULL,
          device TEXT NOT NULL,
          last_active_ts INTEGER NOT NULL
        );`,
      },
    },
    {
      type: 'execute',
      stmt: {
        sql: `CREATE TABLE IF NOT EXISTS developers (
          email TEXT PRIMARY KEY,
          username TEXT,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );`,
      },
    },
  ];

  pendingUsers.forEach((u) => {
    const p = mapLocalUserToCloudPayload(u);
    requests.push({
      type: 'execute',
      stmt: {
        sql: `INSERT OR REPLACE INTO user_registry
          (device_id, username, phone_number, country_region, device, last_active_ts)
          VALUES (?, ?, ?, ?, ?, ?);`,
        args: [
          toTursoArg(p.device_id),
          toTursoArg(p.username),
          toTursoArg(p.phone_number),
          toTursoArg(p.country_region),
          toTursoArg(p.device),
          toTursoArg(p.last_active_ts),
        ],
      },
    });
  });

  pendingDevs.forEach((d) => {
    requests.push({
      type: 'execute',
      stmt: {
        sql: `INSERT OR REPLACE INTO developers
          (email, username, password_hash, role, created_at)
          VALUES (?, ?, ?, ?, ?);`,
        args: [
          toTursoArg(d.email),
          toTursoArg(d.username || null),
          toTursoArg(d.password_hash),
          toTursoArg(d.role),
          toTursoArg(Number(d.created_at) || Date.now()),
        ],
      },
    });
  });

  const selectIdx = requests.length;
  requests.push({
    type: 'execute',
    stmt: {
      sql: 'SELECT device_id, username, phone_number, country_region, device, last_active_ts FROM user_registry ORDER BY last_active_ts DESC;',
    },
  });
  requests.push({ type: 'close' });

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ requests }),
  });
  if (!res.ok) {
    throw new Error(`Turso HTTP ${res.status}`);
  }
  const data = await res.json();
  const results = data?.results || [];
  const errored = results.find((r) => r.type === 'error');
  if (errored) {
    throw new Error(errored.error?.message || 'Turso SQL execution failed');
  }
  const rawRows = parseTursoRows(results[selectIdx]);
  return {
    remoteUsers: rawRows.map(mapCloudRowToLocalEntry),
    syncedUserIds: pendingUsers.map((u) => u.device_id),
  };
}

async function syncWithAppsScript(config, pendingUsers) {
  const syncedUserIds = [];
  let lastReply = null;

  // 1. Push pending user_registry entries via `upsert_user` (strictly NO private data)
  for (const u of pendingUsers) {
    const userPayload = mapLocalUserToCloudPayload(u);
    let { res, parsed } = await appsScriptPost(config.endpointUrl, {
      action: 'upsert_user',
      user: {
        id: userPayload.id,
        username: userPayload.username,
        phone_number: userPayload.phone_number,
        country_region: userPayload.country_region,
        device: userPayload.device,
        account_type: userPayload.account_type,
        created_at: userPayload.created_at,
      },
      ...userPayload,
    });

    // GET fallback in case Android's fetch drops the POST body during 302 redirect
    if (!res.ok || parsed.nonJson) {
      const fb = await appsScriptGet(config.endpointUrl, 'upsert_user', {
        id: userPayload.id,
        username: userPayload.username,
        phone_number: userPayload.phone_number,
        country_region: userPayload.country_region,
        device: userPayload.device,
        account_type: userPayload.account_type,
        created_at: userPayload.created_at,
      });
      res = fb.res;
      parsed = fb.parsed;
    }

    if (res.ok && res.status === 200 && parsed.ok) {
      syncedUserIds.push(u.device_id);
      lastReply = parsed.data;
    } else if (!res.ok) {
      throw new Error(`Apps Script HTTP ${res.status}`);
    } else if (parsed.nonJson) {
      throw new Error('Server returned non-JSON response (check Web App deploy access).');
    }
  }

  // 2. Pull all synced users via `GET ?action=list_users`
  const { res: listRes, parsed: listParsed } = await appsScriptGet(
    config.endpointUrl,
    'list_users'
  );
  if (!listRes.ok) {
    throw new Error(`list_users HTTP ${listRes.status}`);
  }
  if (listParsed.nonJson) {
    throw new Error('list_users returned HTML instead of JSON.');
  }

  const data = listParsed.data;
  if (!lastReply) lastReply = data;
  const rawArray = Array.isArray(data?.users)
    ? data.users
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : [];

  return {
    remoteUsers: rawArray
      .map(mapCloudRowToLocalEntry)
      .filter((u) => u.device_id && u.device_id.length > 0),
    syncedUserIds,
    rawReply: lastReply ? JSON.stringify(lastReply).slice(0, 180) : '',
  };
}

async function syncWithCustomServer(config, pendingUsers, pendingDevs) {
  const url = `${config.endpointUrl}/sync`;
  const headers = { 'Content-Type': 'application/json' };
  if (config.authToken) {
    headers.Authorization = `Bearer ${config.authToken}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      users: pendingUsers.map(mapLocalUserToCloudPayload),
      developers: pendingDevs.map((d) => ({
        email: d.email,
        username: d.username,
        password_hash: d.password_hash,
        role: d.role,
        created_at: d.created_at,
      })),
    }),
  });
  if (!res.ok) {
    throw new Error(`Server HTTP ${res.status}`);
  }
  const text = await res.text().catch(() => '');
  const parsed = safeParseJsonText(text);
  const data = parsed.ok ? parsed.data : {};
  const remote = Array.isArray(data?.users) ? data.users.map(mapCloudRowToLocalEntry) : [];
  return {
    remoteUsers: remote,
    syncedUserIds: pendingUsers.map((u) => u.device_id),
  };
}

/**
 * Health check for Developer Portal → Server Sync → "Test Connection".
 */
export async function testCloudConnection(overrideConfig = null) {
  const config = overrideConfig ? normalizeCloudConfig(overrideConfig) : await getCloudConfig();
  if (!isCloudSyncConfigured(config)) {
    return { ok: false, message: 'Running in Local Only mode (no endpoint configured).' };
  }
  const started = Date.now();
  try {
    if (
      config.mode === CLOUD_MODES.GOOGLE_APPS_SCRIPT ||
      isGoogleAppsScriptUrl(config.endpointUrl)
    ) {
      const { res, parsed } = await appsScriptGet(config.endpointUrl, 'ping');
      const latencyMs = Date.now() - started;
      if (res.status === 200 && parsed.ok) {
        const replyJson = JSON.stringify(parsed.data).slice(0, 180);
        return {
          ok: true,
          status: res.status,
          latencyMs,
          rawReply: replyJson,
          message: `Connected (${latencyMs}ms) · ${replyJson}`,
        };
      }
      if (!res.ok) {
        return { ok: false, status: res.status, latencyMs, message: `HTTP ${res.status}` };
      }
      if (parsed.nonJson) {
        return {
          ok: false,
          status: res.status,
          latencyMs,
          message: 'Received HTML instead of JSON. Ensure Web App access is set to "Anyone".',
        };
      }
      return {
        ok: false,
        status: res.status,
        latencyMs,
        message: `Unexpected response (HTTP ${res.status})`,
      };
    }

    if (config.mode === CLOUD_MODES.TURSO_CLOUD_SQLITE) {
      const headers = { 'Content-Type': 'application/json' };
      if (config.authToken) headers.Authorization = `Bearer ${config.authToken}`;
      const res = await fetch(`${config.endpointUrl}/v2/pipeline`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requests: [{ type: 'execute', stmt: { sql: 'SELECT 1 AS ok;' } }, { type: 'close' }],
        }),
      });
      const latencyMs = Date.now() - started;
      return {
        ok: res.ok,
        status: res.status,
        latencyMs,
        message: res.ok ? `Turso connected (${latencyMs}ms)` : `Turso HTTP ${res.status}`,
      };
    }

    const res = await fetch(`${config.endpointUrl}/ping`, { method: 'GET', redirect: 'follow' });
    const latencyMs = Date.now() - started;
    return {
      ok: res.ok,
      status: res.status,
      latencyMs,
      message: res.ok ? `Server connected (${latencyMs}ms)` : `Server HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      message: err?.message || 'Connection failed (offline or unreachable).',
    };
  }
}

/**
 * Deletes a user remotely from Google Apps Script / Turso / Custom Server.
 * Always offline-safe: never crashes UI if unreachable.
 */
export async function deleteRemoteUser({ id = '', phone_number = '' } = {}, overrideConfig = null) {
  try {
    const config = overrideConfig ? normalizeCloudConfig(overrideConfig) : await getCloudConfig();
    if (!isCloudSyncConfigured(config)) {
      return { ok: true, skipped: true };
    }
    if (
      config.mode === CLOUD_MODES.GOOGLE_APPS_SCRIPT ||
      isGoogleAppsScriptUrl(config.endpointUrl)
    ) {
      const { res, parsed } = await appsScriptPost(config.endpointUrl, {
        action: 'delete_user',
        id: String(id || ''),
        device_id: String(id || ''),
        phone_number: String(phone_number || ''),
      });
      return { ok: res.ok && parsed.ok, status: res.status };
    }
    if (config.mode === CLOUD_MODES.TURSO_CLOUD_SQLITE) {
      const headers = { 'Content-Type': 'application/json' };
      if (config.authToken) headers.Authorization = `Bearer ${config.authToken}`;
      const res = await fetch(`${config.endpointUrl}/v2/pipeline`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requests: [
            {
              type: 'execute',
              stmt: {
                sql: 'DELETE FROM user_registry WHERE device_id = ?;',
                args: [toTursoArg(String(id || ''))],
              },
            },
            { type: 'close' },
          ],
        }),
      });
      return { ok: res.ok, status: res.status };
    }
    return { ok: true, skipped: true };
  } catch (err) {
    return { ok: false, reason: err?.message || 'remote_delete_failed' };
  }
}

/**
 * One-time remote wipe hook triggered by `cloud_reset_v115_pending = '1'`.
 * Deletes test users from remote `user_registry` ONLY — NEVER touches `developers`.
 */
export async function wipeRemoteUserRegistryIfPending(overrideConfig = null) {
  try {
    const settings = await getAllSettings();
    if (settings.cloud_reset_v115_pending !== '1') {
      return { ok: true, skipped: true };
    }

    const config = overrideConfig ? normalizeCloudConfig(overrideConfig) : await getCloudConfig();
    if (!isCloudSyncConfigured(config)) {
      await setSetting('cloud_reset_v115_pending', '0');
      return { ok: true, skipped: true, reason: 'LOCAL_ONLY' };
    }

    if (
      config.mode === CLOUD_MODES.GOOGLE_APPS_SCRIPT ||
      isGoogleAppsScriptUrl(config.endpointUrl)
    ) {
      // Leave Apps Script live records intact; simply clear the old v1.15 flag.
      await setSetting('cloud_reset_v115_pending', '0');
      return { ok: true, skipped: true, reason: 'APPS_SCRIPT' };
    }

    const headers = { 'Content-Type': 'application/json' };
    if (config.authToken) {
      headers.Authorization = `Bearer ${config.authToken}`;
    }

    if (config.mode === CLOUD_MODES.TURSO_CLOUD_SQLITE) {
      const res = await fetch(`${config.endpointUrl}/v2/pipeline`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requests: [
            { type: 'execute', stmt: { sql: 'DELETE FROM user_registry;' } },
            { type: 'close' },
          ],
        }),
      });
      if (!res.ok) throw new Error(`Turso reset HTTP ${res.status}`);
      const data = await res.json().catch(() => ({}));
      const errored = (data?.results || []).find((r) => r.type === 'error');
      if (errored) throw new Error(errored.error?.message || 'Turso reset failed');
    } else {
      const res = await fetch(`${config.endpointUrl}/users/reset`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) throw new Error(`Server reset HTTP ${res.status}`);
    }

    await setSetting('cloud_reset_v115_pending', '0');
    return { ok: true, skipped: false, wiped: true };
  } catch (err) {
    return { ok: false, reason: err?.message || 'remote_wipe_failed' };
  }
}

let syncInFlight = false;

export async function syncNow(overrideConfig = null) {
  const config = overrideConfig ? normalizeCloudConfig(overrideConfig) : await getCloudConfig();
  const counts = await getPendingSyncCounts();

  if (!isCloudSyncConfigured(config)) {
    return {
      ok: true,
      skipped: true,
      reason: 'LOCAL_ONLY',
      mode: config.mode,
      pushedUsers: 0,
      pushedDevs: 0,
      pulledUsers: 0,
      ...counts,
    };
  }

  if (syncInFlight) {
    return {
      ok: true,
      skipped: true,
      reason: 'IN_FLIGHT',
      mode: config.mode,
      ...counts,
    };
  }

  syncInFlight = true;
  devBus.emit('sync.status', { state: 'start', pending: counts });
  try {
    const online = await checkDeviceOnline(config.endpointUrl);
    if (!online) {
      return {
        ok: false,
        offline: true,
        reason: 'Offline — pending records saved locally.',
        mode: config.mode,
        ...counts,
      };
    }

    await wipeRemoteUserRegistryIfPending(config);

    const [pendingUsers, pendingDevs] = await Promise.all([
      getPendingUserRegistryEntries(),
      getPendingDevAccounts(),
    ]);

    const useAppsScript =
      config.mode === CLOUD_MODES.GOOGLE_APPS_SCRIPT ||
      isGoogleAppsScriptUrl(config.endpointUrl);

    const result = useAppsScript
      ? await syncWithAppsScript(config, pendingUsers)
      : config.mode === CLOUD_MODES.TURSO_CLOUD_SQLITE
        ? await syncWithTurso(config, pendingUsers, pendingDevs)
        : await syncWithCustomServer(config, pendingUsers, pendingDevs);

    const syncedIds = result.syncedUserIds || [];
    if (syncedIds.length > 0) {
      await markUserRegistrySynced(syncedIds);
    }
    if (!useAppsScript && pendingDevs.length > 0) {
      await markDevAccountsSynced(pendingDevs.map((d) => d.id));
    }
    const pulledUsers = await mergeRemoteUserRegistryEntries(result.remoteUsers || []);

    const syncTs = Date.now();
    await setSetting('cloud_last_sync_ts', String(syncTs));
    const nextCounts = await getPendingSyncCounts();
    devBus.emit('sync.status', { state: 'ok', pending: nextCounts });

    return {
      ok: true,
      skipped: false,
      mode: config.mode,
      pushedUsers: syncedIds.length,
      pushedDevs: useAppsScript ? 0 : pendingDevs.length,
      pulledUsers,
      lastSyncTs: syncTs,
      rawReply: result.rawReply || '',
      ...nextCounts,
    };
  } catch (err) {
    devBus.emit('sync.status', { state: 'fail', pending: counts, error: err?.message });
    return {
      ok: false,
      offline: false,
      reason: err?.message || 'Sync failed.',
      mode: config.mode,
      ...counts,
    };
  } finally {
    syncInFlight = false;
  }
}

/**
 * Event-driven sync for developer credential updates (SHA-256 hash ONLY — never plaintext!).
 * Safely no-ops if offline or if the Sheet's Code.gs does not yet implement `upsert_dev`.
 */
export async function pushDeveloperCredentialsToSheet(payload = {}) {
  try {
    await clearStaleCloudAuthToken();
    const cfg = await getCloudConfig();
    if (!isCloudSyncConfigured(cfg)) return { ok: false, skipped: true };
    if (
      cfg.mode !== CLOUD_MODES.GOOGLE_APPS_SCRIPT &&
      !isGoogleAppsScriptUrl(cfg.endpointUrl)
    ) {
      return { ok: false, skipped: true };
    }
    const devRow = {
      email: String(payload.email || '').trim().toLowerCase(),
      username: String(payload.username || '').trim().toLowerCase(),
      password_hash: String(payload.password_hash || ''),
      role: String(payload.role || 'OWNER'),
      puzzle_code: String(payload.puzzle_code || ''),
      reveal_key: String(payload.reveal_key || ''),
      updated_at: String(Date.now()),
    };
    const { res, parsed } = await appsScriptPost(cfg.endpointUrl, {
      action: 'upsert_dev',
      developer: devRow,
      ...devRow,
    });
    if (res.ok && parsed.ok) {
      return { ok: true, data: parsed.data };
    }
    return { ok: false, reason: `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, reason: err?.message || 'dev_sync_failed' };
  }
}

export async function deleteDeveloperFromSheet(email) {
  try {
    await clearStaleCloudAuthToken();
    const cfg = await getCloudConfig();
    if (!isCloudSyncConfigured(cfg)) return { ok: false, skipped: true };
    if (
      cfg.mode !== CLOUD_MODES.GOOGLE_APPS_SCRIPT &&
      !isGoogleAppsScriptUrl(cfg.endpointUrl)
    ) {
      return { ok: false, skipped: true };
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return { ok: false, skipped: true };
    const { res, parsed } = await appsScriptPost(cfg.endpointUrl, {
      action: 'delete_dev',
      email: cleanEmail,
    });
    return { ok: Boolean(res.ok && parsed.ok) };
  } catch (err) {
    return { ok: false, reason: err?.message || 'dev_delete_failed' };
  }
}

/**
 * Pulls latest developer credentials (SHA-256 hashes only) when opening Developer Login.
 * Never runs on idle app launch (0 idle background data!).
 */
export async function pullDeveloperCredentialsFromSheet() {
  try {
    await clearStaleCloudAuthToken();
    const cfg = await getCloudConfig();
    if (!isCloudSyncConfigured(cfg)) return { ok: false, skipped: true };
    if (
      cfg.mode !== CLOUD_MODES.GOOGLE_APPS_SCRIPT &&
      !isGoogleAppsScriptUrl(cfg.endpointUrl)
    ) {
      return { ok: false, skipped: true };
    }
    const { res, parsed } = await appsScriptGet(cfg.endpointUrl, 'list_devs');
    if (!res.ok || parsed.nonJson) return { ok: false };
    const list = Array.isArray(parsed.data?.developers)
      ? parsed.data.developers
      : Array.isArray(parsed.data?.data)
        ? parsed.data.data
        : [];
    return { ok: true, developers: list };
  } catch {
    return { ok: false };
  }
}

/**
 * Strictly event-driven sync for PENDING `user_registry` rows ONLY.
 * ZERO idle background polling (0 bytes when no pending profile changes exist!).
 */
export async function syncPendingUsersToSheet(force = false) {
  try {
    await clearStaleCloudAuthToken();
    const cfg = await getCloudConfig();
    if (!isCloudSyncConfigured(cfg)) {
      return { ok: true, skipped: true, reason: 'LOCAL_ONLY' };
    }
    if (!force) {
      const pending = await getPendingUserRegistryEntries();
      if (!pending || pending.length === 0) {
        return { ok: true, skipped: true, reason: 'NO_PENDING_USERS' };
      }
    }
    return await syncNow(cfg);
  } catch (err) {
    return { ok: false, reason: err?.message || 'auto_sync_failed' };
  }
}

export function startAutoSyncListener(onSynced) {
  let active = true;

  const trySyncIfPending = async () => {
    if (!active) return;
    // STRICTLY checks local SQLite first: if 0 PENDING rows, makes ZERO network requests!
    const res = await syncPendingUsersToSheet(false);
    if (res?.ok && !res?.skipped && typeof onSynced === 'function') {
      onSynced(res);
    }
  };

  // 1. Only push if there are genuinely unsynced local rows on launch
  trySyncIfPending().catch(() => {});

  // 2. Retry ONLY when returning to foreground AND PENDING rows exist (no 60s timer loop!)
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      trySyncIfPending().catch(() => {});
    }
  });

  return () => {
    active = false;
    sub?.remove?.();
  };
}
