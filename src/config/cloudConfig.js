/**
 * Cloud Sync Configuration (Offline-First)
 * Connected to the live Google Apps Script Web App backend by default.
 * `allowRuntimeOverride: true` keeps the Developer Portal → Server Sync tab
 * able to inspect, test, or update the endpoint URL later.
 */

export const LIVE_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbycU2SXXmMkATP6bGwiszMR9rbpXBYnE5OK--GWp2D4Fc_FbDkadMpm9GOSSoDDlVi79w/exec';

export const CLOUD_MODES = {
  LOCAL_ONLY: 'LOCAL_ONLY',
  GOOGLE_APPS_SCRIPT: 'GOOGLE_APPS_SCRIPT',
  TURSO_CLOUD_SQLITE: 'TURSO_CLOUD_SQLITE',
  CUSTOM_SERVER: 'CUSTOM_SERVER',
};

export const CLOUD_MODE_LABELS = {
  LOCAL_ONLY: 'Local Device SQLite',
  GOOGLE_APPS_SCRIPT: 'Google Apps Script',
  TURSO_CLOUD_SQLITE: 'Turso Cloud SQLite',
  CUSTOM_SERVER: 'Custom Server',
};

export const DEFAULT_CLOUD_CONFIG = {
  mode: CLOUD_MODES.CUSTOM_SERVER,
  endpointUrl: LIVE_APPS_SCRIPT_URL,
  authToken: '',
  allowRuntimeOverride: true,
};

const VALID_MODES = Object.values(CLOUD_MODES);

export function isGoogleAppsScriptUrl(url = '') {
  return /script\.google\.com\/macros\//i.test(String(url || '').trim());
}

export function normalizeCloudConfig(raw = {}) {
  const mode = VALID_MODES.includes(raw?.mode) ? raw.mode : CLOUD_MODES.LOCAL_ONLY;
  let endpointUrl = String(raw?.endpointUrl || '').trim();
  // Normalize libsql:// URLs to https:// for Turso HTTP pipeline
  if (mode === CLOUD_MODES.TURSO_CLOUD_SQLITE && /^libsql:\/\//i.test(endpointUrl)) {
    endpointUrl = endpointUrl.replace(/^libsql:\/\//i, 'https://');
  }
  endpointUrl = endpointUrl.replace(/\/+$/, '');
  const authToken = String(raw?.authToken || '').trim();
  const allowRuntimeOverride = raw?.allowRuntimeOverride !== false;
  return { mode, endpointUrl, authToken, allowRuntimeOverride };
}

export function isCloudSyncConfigured(cfg = DEFAULT_CLOUD_CONFIG) {
  const normalized = normalizeCloudConfig(cfg);
  if (normalized.mode === CLOUD_MODES.LOCAL_ONLY) return false;
  return /^https?:\/\/.+/i.test(normalized.endpointUrl);
}
