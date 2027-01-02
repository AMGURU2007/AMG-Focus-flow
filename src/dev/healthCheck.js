/**
 * runHealthCheck() — read-mostly, self-cleaning checks (§1.3).
 * Logs `[HC] PASS|WARN|FAIL <area> <detail>` and returns the result list.
 */
import * as Notifications from 'expo-notifications';

import {
  getAllSettings,
  getDb,
  getPendingSyncCounts,
  getReminders,
  getStickyNotes,
  getWidgetNoteMap,
  initDatabase,
  setSetting,
} from '../db/database';
import { checkDeviceOnline, getCloudConfig } from '../services/cloudSyncService';
import { isNativeSpeechAvailable } from '../services/voiceEngine';
import {
  FOCUS_WIDGET_FALLBACK_DIMS,
  buildWidgetSnapshot,
  refreshAllPinnedWidgetsFromDb,
  resolveFocusWidgetNameForSize,
} from '../widget/widgetBridge';

const EXPECTED_TABLES = [
  'tracks',
  'schedule_presets',
  'tasks',
  'work_logs',
  'app_settings',
  'dev_accounts',
  'user_registry',
  'quote_history',
  'app_timers',
  'widget_note_map',
  'reminders',
  'sticky_notes',
  'voice_notes',
  'exams',
  'exam_topics',
  'daily_reflections',
  'brain_dumps',
  'recurring_schedule',
  'deadlines',
  'study_plan_blocks',
];

function record(results, status, area, detail) {
  const line = { status, area, detail: String(detail || '') };
  results.push(line);
  console.log(`[HC] ${status} ${area} ${line.detail}`);
}

async function guard(results, area, fn) {
  try {
    await fn();
  } catch (err) {
    record(results, 'FAIL', area, err?.message || String(err));
  }
}

function hasNaN(obj) {
  return Object.values(obj || {}).some((v) => typeof v === 'number' && !Number.isFinite(v));
}

export async function runHealthCheck() {
  const results = [];

  // DB
  await guard(results, 'DB', async () => {
    await initDatabase();
    const db = await getDb();
    const rows = await db.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table';");
    const names = new Set((rows || []).map((r) => r.name));
    const missing = EXPECTED_TABLES.filter((t) => !names.has(t));
    if (missing.length) record(results, 'FAIL', 'DB', `missing tables: ${missing.join(', ')}`);
    else record(results, 'PASS', 'DB', `${names.size} tables present`);

    await setSetting('__hc__', String(Date.now()));
    const row = await db.getFirstAsync('SELECT value FROM app_settings WHERE key = ?;', ['__hc__']);
    await db.runAsync('DELETE FROM app_settings WHERE key = ?;', ['__hc__']);
    record(results, row ? 'PASS' : 'FAIL', 'DB', row ? 'write+delete ok' : 'write not readable');
  });

  // Cloud Sync
  await guard(results, 'Cloud', async () => {
    const counts = await getPendingSyncCounts();
    record(results, 'PASS', 'Cloud', `pending ${JSON.stringify(counts)}`);
    const cfg = await getCloudConfig();
    if (!cfg?.endpointUrl) {
      record(results, 'WARN', 'Cloud', 'no endpoint URL (local-only mode)');
      return;
    }
    record(results, 'PASS', 'Cloud', `mode ${cfg.mode || '?'} url set`);
    const online = await checkDeviceOnline(cfg.endpointUrl).catch(() => false);
    record(results, online ? 'PASS' : 'WARN', 'Cloud', online ? 'ping ok' : 'offline — ping skipped');
  });

  // Widgets
  await guard(results, 'Widgets', async () => {
    await refreshAllPinnedWidgetsFromDb();
    record(results, 'PASS', 'Widgets', 'refreshAllPinnedWidgetsFromDb resolved');
    const settings = await getAllSettings();
    ['2x1', '4x2', '4x3'].forEach((size) => {
      const name = resolveFocusWidgetNameForSize(size);
      const dims = FOCUS_WIDGET_FALLBACK_DIMS[name];
      const snap = buildWidgetSnapshot({ isDark: settings?.theme_mode === 'dark' });
      const okDims = dims && dims.width > 0 && dims.height > 0 && !hasNaN(dims);
      const ok = okDims && !hasNaN(snap);
      record(
        results,
        ok ? 'PASS' : 'FAIL',
        'Widgets',
        `${size} → ${name} ${dims ? `${dims.width}x${dims.height}` : 'no dims'}${ok ? '' : ' (NaN/invalid)'}`
      );
    });
  });

  // Sticky Notes
  await guard(results, 'Sticky', async () => {
    const [notes, map] = await Promise.all([getStickyNotes(), getWidgetNoteMap()]);
    const ids = new Set((notes || []).map((n) => Number(n.id)));
    const orphans = (map || []).filter((m) => !ids.has(Number(m.sticky_note_id)));
    if (orphans.length) {
      record(results, 'FAIL', 'Sticky', `orphan widget ids: ${orphans.map((o) => o.widget_id).join(', ')}`);
    } else {
      record(results, 'PASS', 'Sticky', `${notes.length} notes, ${map.length} mappings`);
    }
  });

  // Notifications
  await guard(results, 'Notif', async () => {
    const perm = await Notifications.getPermissionsAsync();
    record(results, perm?.granted ? 'PASS' : 'WARN', 'Notif', `permission ${perm?.status || '?'}`);
    const [scheduled, reminders] = await Promise.all([
      Notifications.getAllScheduledNotificationsAsync(),
      getReminders(),
    ]);
    const withId = (reminders || []).filter((r) => r.notification_id && Number(r.is_done) !== 1);
    const schedIds = new Set((scheduled || []).map((n) => n.identifier));
    const missing = withId.filter((r) => !schedIds.has(r.notification_id));
    record(
      results,
      missing.length ? 'WARN' : 'PASS',
      'Notif',
      `${scheduled.length} scheduled, ${withId.length} reminders w/ id, ${missing.length} not found`
    );
  });

  // Voice
  await guard(results, 'Voice', async () => {
    const ok = isNativeSpeechAvailable();
    record(results, ok ? 'PASS' : 'WARN', 'Voice', ok ? 'native speech available' : 'native speech unavailable');
  });

  const fails = results.filter((r) => r.status === 'FAIL').length;
  console.log(`[HC] DONE ${fails} FAIL / ${results.length} checks`);
  return results;
}

export default runHealthCheck;
