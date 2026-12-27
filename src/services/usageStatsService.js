/**
 * Distraction & Screen-Time Impact + Per-App Limit Watcher Service
 * - Uses our local Kotlin Expo module (`modules/usage-stats` -> "UsageStats") inside standalone APKs.
 * - Strictly guarded with `ExecutionEnvironment.StoreClient` and `requireOptionalNativeModule`
 *   so Expo Go never throws missing-module errors.
 */
import { Linking, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';

export const DEFAULT_DISTRACTION_APPS = [
  { name: 'Instagram', minutes: 0 },
  { name: 'Games', minutes: 0 },
  { name: 'YouTube', minutes: 0 },
];

export const KNOWN_DISTRACTION_APPS = [
  { packageName: 'com.instagram.android', appName: 'Instagram', totalMinutes: 0 },
  { packageName: 'com.google.android.youtube', appName: 'YouTube', totalMinutes: 0 },
  { packageName: 'com.pubg.imobile', appName: 'BGMI', totalMinutes: 0 },
  { packageName: 'com.whatsapp', appName: 'WhatsApp', totalMinutes: 0 },
  { packageName: 'com.reddit.frontpage', appName: 'Reddit', totalMinutes: 0 },
  { packageName: 'com.twitter.android', appName: 'X', totalMinutes: 0 },
];

function getUsageStatsNative() {
  if (Platform.OS !== 'android') return null;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return null;
  try {
    return requireOptionalNativeModule('UsageStats') || null;
  } catch {
    return null;
  }
}

export function hasNativeUsageStats() {
  return Boolean(getUsageStatsNative());
}

export async function hasUsageAccess() {
  const native = getUsageStatsNative();
  if (!native || typeof native.hasUsageAccess !== 'function') return false;
  try {
    return Boolean(await native.hasUsageAccess());
  } catch {
    return false;
  }
}

export async function getTodayAppUsage() {
  const native = getUsageStatsNative();
  const byPkg = new Map();

  if (native && typeof native.getTodayAppUsage === 'function') {
    try {
      const rows = await native.getTodayAppUsage();
      if (Array.isArray(rows)) {
        for (const r of rows) {
          const pkg = String(r?.packageName || '').trim();
          if (!pkg) continue;
          byPkg.set(pkg, {
            packageName: pkg,
            appName: String(r?.appName || pkg.split('.').pop() || 'App'),
            totalMinutes: Math.max(0, Number(r?.totalMinutes) || 0),
            lastTimeUsed: Number(r?.lastTimeUsed) || 0,
          });
        }
      }
    } catch {
      // fall through to known apps
    }
  }

  // Ensure popular distraction apps are always selectable even before first usage scan
  for (const known of KNOWN_DISTRACTION_APPS) {
    if (!byPkg.has(known.packageName)) {
      byPkg.set(known.packageName, { ...known, lastTimeUsed: 0 });
    }
  }

  return Array.from(byPkg.values()).sort((a, b) => b.totalMinutes - a.totalMinutes);
}

export async function startAppLimitWatcher(config) {
  const native = getUsageStatsNative();
  if (!native || typeof native.startAppLimitWatcher !== 'function') return false;
  try {
    await native.startAppLimitWatcher(JSON.stringify(config || {}));
    return true;
  } catch {
    return false;
  }
}

export async function updateWatcherContext(config) {
  const native = getUsageStatsNative();
  if (!native || typeof native.updateWatcherContext !== 'function') return false;
  try {
    await native.updateWatcherContext(JSON.stringify(config || {}));
    return true;
  } catch {
    return false;
  }
}

export async function stopAppLimitWatcher() {
  const native = getUsageStatsNative();
  if (!native || typeof native.stopAppLimitWatcher !== 'function') return false;
  try {
    await native.stopAppLimitWatcher();
    return true;
  } catch {
    return false;
  }
}

export async function isAppLimitWatcherRunning() {
  const native = getUsageStatsNative();
  if (!native || typeof native.isWatcherRunning !== 'function') return false;
  try {
    return Boolean(await native.isWatcherRunning());
  } catch {
    return false;
  }
}

export async function getNativeNudgeTimestamps() {
  const native = getUsageStatsNative();
  if (!native || typeof native.getNudgeTimestamps !== 'function') return {};
  try {
    const map = await native.getNudgeTimestamps();
    return map && typeof map === 'object' ? map : {};
  } catch {
    return {};
  }
}

export function parseDistractionApps(rawJson) {
  try {
    const arr = JSON.parse(rawJson || '[]');
    if (Array.isArray(arr) && arr.length > 0) {
      return arr.map((item) => ({
        name: String(item?.name || 'App'),
        minutes: Math.max(0, Number(item?.minutes) || 0),
      }));
    }
  } catch {
    // ignore malformed json
  }
  return [...DEFAULT_DISTRACTION_APPS];
}

export function computeDistractionImpact(distractionApps = [], dailyFocusMinutes = 0) {
  const list = Array.isArray(distractionApps) ? distractionApps : [];
  const totalDistractionMin = list.reduce((sum, app) => sum + Math.max(0, Number(app?.minutes) || 0), 0);
  const focusMin = Math.max(0, Number(dailyFocusMinutes) || 0);
  const denom = Math.max(60, focusMin + totalDistractionMin);
  const impactPct = Math.min(100, Math.round((totalDistractionMin / denom) * 100));

  let severity = 'low';
  let label = 'Focused';
  if (impactPct >= 35 || totalDistractionMin >= 90) {
    severity = 'high';
    label = 'High Impact';
  } else if (impactPct >= 15 || totalDistractionMin >= 40) {
    severity = 'moderate';
    label = 'Moderate';
  }

  return {
    totalDistractionMin,
    focusMin,
    impactPct,
    severity,
    label,
  };
}

export async function openAndroidUsageAccessSettings() {
  const native = getUsageStatsNative();
  if (native && typeof native.openUsageAccessSettings === 'function') {
    try {
      await native.openUsageAccessSettings();
      return true;
    } catch {
      // fall through to Linking
    }
  }
  if (Platform.OS !== 'android') {
    await Linking.openSettings().catch(() => {});
    return false;
  }
  try {
    await Linking.sendIntent('android.settings.USAGE_ACCESS_SETTINGS');
    return true;
  } catch {
    try {
      await Linking.openSettings();
      return true;
    } catch {
      return false;
    }
  }
}

export async function finishWidgetOverlay() {
  const native = getUsageStatsNative();
  if (native && typeof native.finishOverlay === 'function') {
    try {
      await native.finishOverlay();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function openMainAppFromOverlay(route = 'Home') {
  const safeRoute = String(route || 'Home').trim() || 'Home';
  const native = getUsageStatsNative();
  if (native && typeof native.openMainAppRoute === 'function') {
    try {
      await native.openMainAppRoute(safeRoute);
      return true;
    } catch {
      // fallback to Linking
    }
  }
  try {
    await Linking.openURL(`amgfocusflow://screen/${safeRoute}`);
    return true;
  } catch {
    return false;
  }
}

export async function requestNativePinWidget(widgetName) {
  const native = getUsageStatsNative();
  if (!native || typeof native.pinWidgetProvider !== 'function') {
    return { supported: false, pinned: false };
  }
  try {
    const pinned = Boolean(await native.pinWidgetProvider(String(widgetName || '')));
    return { supported: true, pinned };
  } catch {
    return { supported: false, pinned: false };
  }
}

export async function enableVoiceMicRouting(profile = 'auto') {
  const native = getUsageStatsNative();
  if (!native || typeof native.enableVoiceMicRouting !== 'function') {
    return { ok: false, route: 'default' };
  }
  try {
    const res = await native.enableVoiceMicRouting(String(profile || 'auto'));
    return res && typeof res === 'object' ? res : { ok: true, route: 'built_in_comm' };
  } catch {
    return { ok: false, route: 'default' };
  }
}

export async function disableVoiceMicRouting() {
  const native = getUsageStatsNative();
  if (!native || typeof native.disableVoiceMicRouting !== 'function') {
    return false;
  }
  try {
    return Boolean(await native.disableVoiceMicRouting());
  } catch {
    return false;
  }
}
