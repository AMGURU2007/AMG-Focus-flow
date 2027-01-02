import * as SQLite from 'expo-sqlite';
import { devBus } from '../dev/devBus';
import { run001AudienceTables } from './migrations/001_audience_tables';
import { DEFAULT_CLOUD_CONFIG } from '../config/cloudConfig';
import {
  addMinutesToHHMM,
  formatDateYYYYMMDD,
  subtractMinutesFromHHMM,
} from '../services/taskWindowEngine';

const DB_NAME = 'amg_focus_flow.db';
const SCHEMA_VERSION = 18;

const PRIMARY_DEV_EMAIL_SEED = 'amguruprasathdeveloper@gmail.com';
const LEGACY_TYPO_DEV_EMAIL = 'amguprasathdeveloper@gmail.com';
const PRIMARY_DEV_HASH_SEED = '730c3906e93a7a1f908cb093f401fff981b2ce17b8e1c7bbf13fe16c5903fd8b';

let dbPromise = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME);
  }
  return dbPromise;
}

const DEFAULT_SETTINGS = {
  is_logged_in: '',
  user_name: '',
  user_phone: '',
  user_email: '',
  user_country: 'India',
  user_state: 'Tamil Nadu',
  theme_mode: 'system', // 'system' | 'light' | 'dark' | 'amoled'
  color_theme: 'coral', // 'coral' | 'sky' | 'sage' | 'lavender' | 'rose' | 'gold' | 'custom'
  custom_accent_hex: '#FF5A36',
  cockpit_mode: 'internship', // 'student' | 'internship' | 'zen'
  audience_mode: 'hybrid', // 'student' | 'working_pro' | 'hybrid'
  work_hours_boundary_enabled: 'false',
  work_hours_start: '09:00',
  work_hours_end: '18:00',
  show_wishes: 'true',
  user_birthday_mmdd: '',
  user_anniversary_mmdd: '',
  water_goal_glasses: '8',
  water_today_date: '',
  water_today_glasses: '0',
  daily_deep_cap_min: '360',
  home_layout: 'executive',
  home_card_style: 'neumorphic', // 'neumorphic' | 'glass' | 'flat'
  home_corner_radius: '22',
  home_border_glow: 'subtle', // 'off' | 'subtle' | 'vibrant'
  home_density: 'spacious', // 'compact' | 'spacious'
  home_section_order: '["timer","tasks","donut","bars","cap_toggles"]',
  home_show_timer: 'true',
  home_show_tasks: 'true',
  home_show_donut: 'true',
  home_show_bars: 'true',
  home_show_cap_toggles: 'true',
  has_seen_welcome: '0',
  has_completed_onboarding: '0',
  has_completed_tour: '0',
  has_prompted_home_widget: '0',
  morning_prompt_enabled: 'true',
  morning_prompt_time: '05:00',
  routine_alerts_enabled: 'true',
  night_reflection_enabled: 'true',
  night_reflection_time: '21:30',
  widget_bg_photo_uri: '',
  widget_bg_overlay_mode: 'dark',
  widget_bg_overlay_opacity: '0.52',
  strict_focus_lock_active: '0',
  strict_focus_backup_limits_json: '',
  pending_pin_sticky_note_id: '',
  incomplete_alert_time: '18:00',
  incomplete_alert_on: 'true',
  default_lead_minutes: '120',
  daily_focus_goal_min: '300',
  leisure_cap_min: '45',
  focus_mode_enabled: 'false',
  block_alerts_enabled: 'true',
  widget_primary_track: '',
  widget_template_id: 'classic',
  widget_shape: 'card_4x3',
  widget_surface_style: 'minimal_ivory',
  companion_id: 'study_book',
  smiley_mood: 'happy',
  widget_config_json: '{"showTimer":true,"showRing":true,"showTasks":true,"showSmiley":true,"showGraph":true,"showExam":true,"showStreak":true,"showAddBtn":true,"showStickyBtn":true,"showTicker":true,"tickerMode":"single","iconShape":"squircle","iconSizeDp":44,"iconBorderRing":true,"showIconCaption":true,"innerPaddingDp":8,"fontScalePct":100,"cornerRadius":24,"swapMiddleLR":false,"swapBottomLR":false,"blockOrder":["header","main","footer","ticker"],"proColors":{}}',
  sticky_widget_style_json: '{"color":"#FEF3C7","fontStyle":"clean","size":"medium","sizePreset":"small_2x2","paperStyle":"executive","transparency":"solid","roundness":"rounded"}',
  schedule_mode: 'NORMAL',
  schedule_mode_meta_json: '{"durationDays":7,"subjects":[]}',
  distraction_apps_json: '[{"name":"Instagram","minutes":0},{"name":"Games","minutes":0},{"name":"YouTube","minutes":0}]',
  biometric_lock_enabled: 'false',
  leisure_today_date: '',
  leisure_today_minutes: '0',
  user_account_type: 'PRIMARY',
  user_role_subtitle: '',
  secondary_calendar: 'none',
  regional_calendar_mode: 'auto',
  smart_reminder_enabled: 'false',
  smart_reminder_target_time: '18:00',
  smart_reminder_lead_minutes: '30',
  smart_reminder_label: 'Daily Wrap-Up',
  smart_reminder_notif_ids: '[]',
  home_weekly_card_title: 'Weekly Time Spent',
  home_summary_card_title: 'Focus Snapshot',
  cloud_sync_mode: DEFAULT_CLOUD_CONFIG.mode,
  cloud_endpoint_url: DEFAULT_CLOUD_CONFIG.endpointUrl,
  cloud_user_override: '0',
  cloud_last_sync_ts: '0',
  dev_trigger_step: '1',
  dev_initial_trigger_step: '1',
  dev_lockout_until: '0',
  dev_reveal_key: '995239',
  dev_puzzle_code: '5577',
  voice_translate_target: 'none',
  voice_keep_both: '0',
  voice_mic_profile: 'auto',
  voice_auto_open_mic: '0',
};

export async function initDatabase() {
  const db = await getDb();

  try {
    await db.execAsync('PRAGMA foreign_keys = ON;');
    const versionRow = await db.getFirstAsync('PRAGMA user_version;');
    const currentVersion = Number(versionRow?.user_version || 0);

    // Always ensure core tables exist idempotently
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS tracks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        color_hex TEXT NOT NULL,
        icon_name TEXT NOT NULL,
        goal_type TEXT NOT NULL DEFAULT 'GOAL',
        target_minutes INTEGER NOT NULL,
        period TEXT NOT NULL DEFAULT 'MONTHLY',
        is_archived INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS schedule_presets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        track_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        scheduled_date TEXT NOT NULL,
        visible_from_time TEXT NOT NULL,
        due_time TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 1,
        pin_to_widget INTEGER NOT NULL DEFAULT 0,
        is_completed INTEGER NOT NULL DEFAULT 0,
        completed_at INTEGER,
        FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_tasks_date_status ON tasks(scheduled_date, is_completed);

      CREATE TABLE IF NOT EXISTS work_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        track_id INTEGER NOT NULL,
        start_ts INTEGER NOT NULL,
        end_ts INTEGER,
        duration_minutes INTEGER NOT NULL DEFAULT 0,
        note TEXT DEFAULT '',
        is_manual INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_worklogs_start ON work_logs(start_ts);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dev_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        username TEXT,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'primary',
        created_at INTEGER NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      );

      CREATE TABLE IF NOT EXISTS user_registry (
        device_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        masked_phone TEXT,
        masked_email TEXT,
        phone_hash TEXT,
        account_type TEXT NOT NULL DEFAULT 'PRIMARY',
        country TEXT,
        state TEXT,
        device_name TEXT,
        os_info TEXT,
        last_active_ts INTEGER NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      );

      CREATE TABLE IF NOT EXISTS quote_history (
        quote_id INTEGER PRIMARY KEY,
        shown_at INTEGER NOT NULL,
        slot_key TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_timers (
        package_name TEXT PRIMARY KEY,
        app_name TEXT NOT NULL,
        limit_minutes INTEGER NOT NULL DEFAULT 5,
        is_enabled INTEGER NOT NULL DEFAULT 1,
        cooldown_minutes INTEGER NOT NULL DEFAULT 10,
        last_nudged_at INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS widget_note_map (
        widget_id INTEGER PRIMARY KEY,
        sticky_note_id INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        reminder_date TEXT NOT NULL,
        reminder_time TEXT NOT NULL,
        repeat_daily INTEGER NOT NULL DEFAULT 0,
        is_done INTEGER NOT NULL DEFAULT 0,
        notification_id TEXT
      );

      CREATE TABLE IF NOT EXISTS sticky_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#FEF08A',
        is_pinned INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        is_done INTEGER NOT NULL DEFAULT 0,
        pos_x REAL NOT NULL DEFAULT 0,
        pos_y REAL NOT NULL DEFAULT 0,
        paper_style TEXT NOT NULL DEFAULT 'curled',
        font_size TEXT NOT NULL DEFAULT 'medium',
        font_style TEXT NOT NULL DEFAULT 'handwritten',
        width REAL NOT NULL DEFAULT 0,
        height REAL NOT NULL DEFAULT 116
      );

      CREATE TABLE IF NOT EXISTS voice_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        mode TEXT NOT NULL DEFAULT 'FULL',
        page_number INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS exams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        exam_date TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS exam_topics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        is_completed INTEGER NOT NULL DEFAULT 0,
        completed_at INTEGER,
        FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS daily_reflections (
        reflection_date TEXT PRIMARY KEY,
        mood_rating TEXT NOT NULL,
        note TEXT DEFAULT '',
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_dumps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        is_triaged INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
    `);

    if (currentVersion === 1) {
      const existingNameRow = await db.getFirstAsync(
        'SELECT value FROM app_settings WHERE key = ?;',
        ['user_name']
      );
      const existingPhoneRow = await db.getFirstAsync(
        'SELECT value FROM app_settings WHERE key = ?;',
        ['user_phone']
      );
      const isPhase1Demo =
        (existingNameRow?.value || '') === 'Guru Prasad' &&
        !(existingPhoneRow?.value || '').trim();

      if (isPhase1Demo) {
        await db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM tasks;');
          await db.runAsync('DELETE FROM work_logs;');
          await db.runAsync('DELETE FROM tracks;');
          await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['user_name', '']);
          await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['user_phone', '']);
          await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['has_completed_onboarding', '0']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['has_completed_tour', '0']);
          await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['leisure_today_minutes', '0']);
          await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['widget_primary_track', '']);
        });
      }
    }

    await ensureDefaultSettings(db);
    await ensureDefaultPreset(db);
    await ensurePrimaryDevAccount(db);

    // One-time Phase 1.14 clean reset of ALL old user data while STRICTLY preserving developer data
    const cleanResetFlagRow = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['full_clean_reset_v114']
    );
    if (cleanResetFlagRow?.value !== '1') {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM tasks;');
        await db.runAsync('DELETE FROM work_logs;');
        await db.runAsync('DELETE FROM tracks;');
        await db.runAsync('DELETE FROM reminders;');
        await db.runAsync('DELETE FROM sticky_notes;');
        await db.runAsync('DELETE FROM voice_notes;');
        await db.runAsync('DELETE FROM quote_history;');
        await db.runAsync('DELETE FROM user_registry;');

        const userResets = [
          ['is_logged_in', ''],
          ['user_name', ''],
          ['user_phone', ''],
          ['user_email', ''],
          ['user_role_subtitle', ''],
          ['user_account_type', 'PRIMARY'],
          ['has_seen_welcome', '0'],
          ['has_completed_onboarding', '0'],
          ['has_completed_tour', '0'],
          ['color_theme', 'coral'],
          ['custom_accent_hex', '#FF5A36'],
          ['widget_primary_track', ''],
          ['leisure_today_minutes', '0'],
          ['leisure_today_date', ''],
          // Reset dev entry trigger/lockout ONLY; NEVER touch dev_accounts, dev_reveal_key, dev_puzzle_code, or dev_initial_trigger_step
          ['dev_trigger_step', '1'],
          ['dev_lockout_until', '0'],
          ['full_clean_reset_v114', '1'],
        ];
        for (const [k, v] of userResets) {
          await db.runAsync(
            'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
            [k, v]
          );
        }
      });
    }

    // One-time Phase 1.15 FULL fresh-start wipe of ALL user data (local + remote flag)
    // STRICTLY preserves dev_accounts, dev_reveal_key, dev_puzzle_code, and dev_initial_trigger_step
    const cleanResetV115Row = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['full_clean_reset_v115']
    );
    if (cleanResetV115Row?.value !== '1') {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM tasks;');
        await db.runAsync('DELETE FROM work_logs;');
        await db.runAsync('DELETE FROM tracks;');
        await db.runAsync('DELETE FROM schedule_presets;');
        await db.runAsync('DELETE FROM reminders;');
        await db.runAsync('DELETE FROM sticky_notes;');
        await db.runAsync('DELETE FROM voice_notes;');
        await db.runAsync('DELETE FROM quote_history;');
        await db.runAsync('DELETE FROM user_registry;');

        const freshResets = [
          ['is_logged_in', ''],
          ['user_name', ''],
          ['user_phone', ''],
          ['user_email', ''],
          ['user_role_subtitle', ''],
          ['user_account_type', 'PRIMARY'],
          ['has_seen_welcome', '0'],
          ['has_completed_onboarding', '0'],
          ['has_completed_tour', '0'],
          ['color_theme', 'coral'],
          ['custom_accent_hex', '#FF5A36'],
          ['widget_primary_track', ''],
          ['leisure_today_minutes', '0'],
          ['leisure_today_date', ''],
          ['cloud_reset_v115_pending', '1'],
          // Reset trigger/lockout ONLY; NEVER modify dev_accounts or owner security secrets
          ['dev_trigger_step', '1'],
          ['dev_lockout_until', '0'],
          ['full_clean_reset_v115', '1'],
        ];
        for (const [k, v] of freshResets) {
          await db.runAsync(
            'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
            [k, v]
          );
        }
      });
      await ensureDefaultPreset(db);
    }

    // One-time Phase 1.16 fresh-start wipe of ALL user data (local + remote user_registry flag)
    // STRICTLY preserves dev_accounts, dev_reveal_key, dev_puzzle_code, and dev_initial_trigger_step
    const cleanResetV116Row = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['full_clean_reset_v116']
    );
    if (cleanResetV116Row?.value !== '1') {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM tasks;');
        await db.runAsync('DELETE FROM work_logs;');
        await db.runAsync('DELETE FROM tracks;');
        await db.runAsync('DELETE FROM schedule_presets;');
        await db.runAsync('DELETE FROM reminders;');
        await db.runAsync('DELETE FROM sticky_notes;');
        await db.runAsync('DELETE FROM voice_notes;');
        await db.runAsync('DELETE FROM quote_history;');
        await db.runAsync('DELETE FROM user_registry;');

        const v116Resets = [
          ['is_logged_in', ''],
          ['user_name', ''],
          ['user_phone', ''],
          ['user_email', ''],
          ['user_role_subtitle', ''],
          ['user_account_type', 'PRIMARY'],
          ['has_seen_welcome', '0'],
          ['has_completed_onboarding', '0'],
          ['has_completed_tour', '0'],
          ['color_theme', 'coral'],
          ['custom_accent_hex', '#FF5A36'],
          ['widget_primary_track', ''],
          ['leisure_today_minutes', '0'],
          ['leisure_today_date', ''],
          ['cloud_reset_v115_pending', '1'],
          // Reset trigger/lockout ONLY; NEVER modify dev_accounts or owner security secrets
          ['dev_trigger_step', '1'],
          ['dev_lockout_until', '0'],
          ['full_clean_reset_v116', '1'],
        ];
        for (const [k, v] of v116Resets) {
          await db.runAsync(
            'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
            [k, v]
          );
        }
      });
      await ensureDefaultPreset(db);
    }

    // One-time cloud URL & stale auth token reset (v1.18) -> always use exact live Apps Script URL
    const cloudResetV118Row = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['cloud_url_reset_v118']
    );
    if (cloudResetV118Row?.value !== '1') {
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM app_settings WHERE key = ?;', ['cloud_auth_token']);
        await db.runAsync(
          'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
          ['cloud_sync_mode', DEFAULT_CLOUD_CONFIG.mode]
        );
        await db.runAsync(
          'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
          ['cloud_endpoint_url', DEFAULT_CLOUD_CONFIG.endpointUrl]
        );
        await db.runAsync(
          'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
          ['cloud_user_override', '0']
        );
        await db.runAsync(
          'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
          ['cloud_url_reset_v118', '1']
        );
      });
    }

    // Existing users with a saved profile skip the fresh-install welcome splash
    const existingProfileRow = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['user_name']
    );
    const welcomeRow = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['has_seen_welcome']
    );
    const onboardingRow = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['has_completed_onboarding']
    );
    if (String(existingProfileRow?.value || '').trim() && welcomeRow?.value !== '1') {
      await db.runAsync(
        'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
        ['has_seen_welcome', '1']
      );
    }
    if (String(existingProfileRow?.value || '').trim() && onboardingRow?.value !== '1') {
      await db.runAsync(
        'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
        ['has_completed_onboarding', '1']
      );
    }

    // One-time Phase 1.11 reset: clear any prior lockout & start fresh at Stage 1 (App Icon)
    const resetFlagRow = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['dev_reset_v111']
    );
    if (resetFlagRow?.value !== '1') {
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_lockout_until', '0']);
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_trigger_step', '1']);
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_initial_trigger_step', '1']);
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_reset_v111', '1']);
    }

    // Notice: if an old `sticky_widget_style_json` used muddy frosted transparency, upgrade to crisp solid paper
    const v321Fix = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['widget_v321_solid_fix']
    );
    if (v321Fix?.value !== '1') {
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['widget_template_id', 'classic']);
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['sticky_widget_style_json', '{"color":"#FEF08A","fontStyle":"handwritten","size":"medium","sizePreset":"small_2x2","paperStyle":"pushpin","transparency":"solid","roundness":"rounded"}']);
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['widget_v321_solid_fix', '1']);
    }

    // One-time v3.20 recovery: clear any stuck developer trigger lockout & reset to Stage 1 (App Logo)
    // Strictly preserves dev_accounts, owner credentials, dev_reveal_key, and custom dev_puzzle_code.
    const devResetV320 = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?;',
      ['dev_reset_v320']
    );
    if (devResetV320?.value !== '1') {
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_lockout_until', '0']);
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_trigger_step', '1']);
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_initial_trigger_step', '1']);
      const puzzleRow = await db.getFirstAsync(
        'SELECT value FROM app_settings WHERE key = ?;',
        ['dev_puzzle_code']
      );
      if (!String(puzzleRow?.value || '').trim()) {
        await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_puzzle_code', '5577']);
      }
      await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['dev_reset_v320', '1']);
    }

    // Safe v3 -> v4 -> v5 upgrades
    try {
      await db.execAsync('ALTER TABLE dev_accounts ADD COLUMN username TEXT;');
    } catch {
      // already exists
    }
    try {
      await db.execAsync('ALTER TABLE user_registry ADD COLUMN phone_hash TEXT;');
    } catch {
      // already exists
    }
    try {
      await db.execAsync("ALTER TABLE user_registry ADD COLUMN account_type TEXT NOT NULL DEFAULT 'PRIMARY';");
    } catch {
      // already exists
    }
    // Safe v6 -> v7 upgrades (cloud sync_status + trackable/draggable sticky notes)
    try {
      await db.execAsync("ALTER TABLE user_registry ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'PENDING';");
    } catch {
      // already exists
    }
    try {
      await db.execAsync("ALTER TABLE dev_accounts ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'PENDING';");
    } catch {
      // already exists
    }
    try {
      await db.execAsync('ALTER TABLE sticky_notes ADD COLUMN is_done INTEGER NOT NULL DEFAULT 0;');
    } catch {
      // already exists
    }
    try {
      await db.execAsync('ALTER TABLE sticky_notes ADD COLUMN pos_x REAL NOT NULL DEFAULT 0;');
    } catch {
      // already exists
    }
    try {
      await db.execAsync('ALTER TABLE sticky_notes ADD COLUMN pos_y REAL NOT NULL DEFAULT 0;');
    } catch {
      // already exists
    }
    const v14StickyAlters = [
      "ALTER TABLE sticky_notes ADD COLUMN paper_style TEXT NOT NULL DEFAULT 'curled';",
      "ALTER TABLE sticky_notes ADD COLUMN font_size TEXT NOT NULL DEFAULT 'medium';",
      "ALTER TABLE sticky_notes ADD COLUMN font_style TEXT NOT NULL DEFAULT 'handwritten';",
      'ALTER TABLE sticky_notes ADD COLUMN width REAL NOT NULL DEFAULT 0;',
      'ALTER TABLE sticky_notes ADD COLUMN height REAL NOT NULL DEFAULT 116;',
    ];
    for (const sql of v14StickyAlters) {
      try {
        await db.execAsync(sql);
      } catch {
        // column already exists
      }
    }
    // Safe v11 -> v12 upgrades (Smart Task/Routine engine + Reminder types)
    const v12Alters = [
      'ALTER TABLE tasks ADD COLUMN from_time TEXT;',
      'ALTER TABLE tasks ADD COLUMN to_time TEXT;',
      'ALTER TABLE tasks ADD COLUMN pre_alert_minutes INTEGER NOT NULL DEFAULT 15;',
      "ALTER TABLE tasks ADD COLUMN task_type TEXT NOT NULL DEFAULT 'NORMAL';",
      "ALTER TABLE tasks ADD COLUMN end_date TEXT DEFAULT '';",
      "ALTER TABLE tasks ADD COLUMN routine_group TEXT DEFAULT '';",
      "ALTER TABLE tasks ADD COLUMN attendance_status TEXT NOT NULL DEFAULT 'PENDING';",
      "ALTER TABLE tasks ADD COLUMN status TEXT NOT NULL DEFAULT 'PENDING';",
      "ALTER TABLE reminders ADD COLUMN reminder_type TEXT NOT NULL DEFAULT 'REMINDER';",
      'ALTER TABLE reminders ADD COLUMN pre_alert_minutes INTEGER NOT NULL DEFAULT 15;',
      "ALTER TABLE reminders ADD COLUMN status TEXT NOT NULL DEFAULT 'PENDING';",
      "ALTER TABLE sticky_notes ADD COLUMN size_preset TEXT NOT NULL DEFAULT 'small_2x2';",
      'ALTER TABLE tasks ADD COLUMN is_mit INTEGER NOT NULL DEFAULT 0;',
      "ALTER TABLE tasks ADD COLUMN cognitive_load TEXT NOT NULL DEFAULT 'DEEP';",
      "ALTER TABLE voice_notes ADD COLUMN raw_text TEXT NOT NULL DEFAULT '';",
      "ALTER TABLE voice_notes ADD COLUMN cleaned_text TEXT NOT NULL DEFAULT '';",
    ];
    for (const sql of v12Alters) {
      try {
        await db.execAsync(sql);
      } catch {
        // column already exists
      }
    }

    // Fix earlier typo email & upgrade legacy role labels cleanly
    const typoRow = await db.getFirstAsync(
      'SELECT * FROM dev_accounts WHERE LOWER(email) = LOWER(?);',
      [LEGACY_TYPO_DEV_EMAIL]
    );
    if (typoRow) {
      const correctExists = await db.getFirstAsync(
        'SELECT id FROM dev_accounts WHERE LOWER(email) = LOWER(?);',
        [PRIMARY_DEV_EMAIL_SEED]
      );
      if (!correctExists) {
        await db.runAsync(
          'UPDATE dev_accounts SET email = ?, password_hash = ?, role = ? WHERE id = ?;',
          [PRIMARY_DEV_EMAIL_SEED, PRIMARY_DEV_HASH_SEED, 'OWNER', typoRow.id]
        );
      } else {
        await db.runAsync('DELETE FROM dev_accounts WHERE id = ?;', [typoRow.id]);
      }
    }
    await db.runAsync("UPDATE dev_accounts SET role = 'OWNER' WHERE role = 'primary';");
    await db.runAsync("UPDATE dev_accounts SET role = 'VIEW_ONLY' WHERE role = 'secondary';");

    if (currentVersion < SCHEMA_VERSION) {
      await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
    }

    await run001AudienceTables(db);
    return db;
  } catch (err) {
    console.error('Database initialization error:', err);
    throw err;
  }
}

async function ensureDefaultSettings(db) {
  const todayStr = formatDateYYYYMMDD(new Date());
  for (const [key, defaultValue] of Object.entries(DEFAULT_SETTINGS)) {
    const val = key === 'leisure_today_date' ? todayStr : defaultValue;
    await db.runAsync(
      'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?);',
      [key, val]
    );
  }
}

async function ensureDefaultPreset(db) {
  const presetCountRow = await db.getFirstAsync('SELECT COUNT(*) AS cnt FROM schedule_presets;');
  if (Number(presetCountRow?.cnt || 0) === 0) {
    await db.runAsync('INSERT INTO schedule_presets (name, is_active) VALUES (?, 1);', ['Normal Week']);
  }
}

async function ensurePrimaryDevAccount(db) {
  const countRow = await db.getFirstAsync('SELECT COUNT(*) AS cnt FROM dev_accounts;');
  if (Number(countRow?.cnt || 0) === 0) {
    await db.runAsync(
      'INSERT INTO dev_accounts (email, password_hash, role, created_at) VALUES (?, ?, ?, ?);',
      [PRIMARY_DEV_EMAIL_SEED, PRIMARY_DEV_HASH_SEED, 'OWNER', Date.now()]
    );
  }
}

/* ==================== DEVELOPER ACCOUNTS ==================== */

export async function getDevAccounts() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM dev_accounts ORDER BY id ASC;');
}

export async function getDevAccountByEmail(email) {
  const db = await getDb();
  return db.getFirstAsync(
    'SELECT * FROM dev_accounts WHERE LOWER(email) = LOWER(?) LIMIT 1;',
    [String(email || '').trim()]
  );
}

export async function getDevAccountByIdentifier(identifier) {
  const db = await getDb();
  const clean = String(identifier || '').trim();
  return db.getFirstAsync(
    'SELECT * FROM dev_accounts WHERE LOWER(email) = LOWER(?) OR (username IS NOT NULL AND username != "" AND LOWER(username) = LOWER(?)) LIMIT 1;',
    [clean, clean]
  );
}

export async function insertDevAccount({ email, username = null, password_hash, role = 'secondary', sync_status = 'PENDING' }) {
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO dev_accounts (email, username, password_hash, role, created_at, sync_status) VALUES (?, ?, ?, ?, ?, ?);',
    [
      String(email || '').trim().toLowerCase(),
      username ? String(username).trim().toLowerCase() : null,
      password_hash,
      role,
      Date.now(),
      sync_status === 'SYNCED' ? 'SYNCED' : 'PENDING',
    ]
  );
  return res.lastInsertRowId;
}

export async function updateDevPasswordHash(email, password_hash) {
  const db = await getDb();
  await db.runAsync(
    "UPDATE dev_accounts SET password_hash = ?, sync_status = 'PENDING' WHERE LOWER(email) = LOWER(?);",
    [password_hash, String(email || '').trim()]
  );
}

export async function updateDevCustomCredentials(email, username, password_hash) {
  const db = await getDb();
  await db.runAsync(
    "UPDATE dev_accounts SET username = ?, password_hash = ?, sync_status = 'PENDING' WHERE LOWER(email) = LOWER(?);",
    [String(username || '').trim().toLowerCase(), password_hash, String(email || '').trim()]
  );
}

export async function deleteDevAccountById(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM dev_accounts WHERE id = ?;', [Number(id)]);
}

export async function deleteDevAccountByEmail(email) {
  const db = await getDb();
  await db.runAsync('DELETE FROM dev_accounts WHERE LOWER(email) = LOWER(?);', [
    String(email || '').trim(),
  ]);
}

export async function upsertRemoteDevAccount({ email, username = null, password_hash, role = 'VIEW_ONLY', created_at = null }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return false;
  const db = await getDb();
  const existing = await db.getFirstAsync(
    'SELECT * FROM dev_accounts WHERE LOWER(email) = LOWER(?) LIMIT 1;',
    [cleanEmail]
  );
  const nextHash = String(password_hash || '').trim() || existing?.password_hash || '';
  if (!nextHash) return false;
  const nextUser =
    username !== undefined && username !== null && String(username).trim() !== ''
      ? String(username).trim().toLowerCase()
      : existing?.username || null;
  const nextRole = String(role || existing?.role || 'VIEW_ONLY');

  if (existing) {
    await db.runAsync(
      "UPDATE dev_accounts SET username = ?, password_hash = ?, role = ?, sync_status = 'SYNCED' WHERE id = ?;",
      [nextUser, nextHash, nextRole, existing.id]
    );
  } else {
    await db.runAsync(
      "INSERT INTO dev_accounts (email, username, password_hash, role, created_at, sync_status) VALUES (?, ?, ?, ?, ?, 'SYNCED');",
      [cleanEmail, nextUser, nextHash, nextRole, Number(created_at) || Date.now()]
    );
  }
  return true;
}

/* ==================== QUOTE HISTORY (LOCAL) ==================== */

export async function getQuoteHistory() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM quote_history ORDER BY shown_at DESC;');
}

export async function recordQuoteShown(quoteId, slotKey, shownAt = Date.now()) {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO quote_history (quote_id, shown_at, slot_key) VALUES (?, ?, ?);',
    [Number(quoteId), Number(shownAt), String(slotKey)]
  );
}

/* ==================== REMINDERS (100% LOCAL) ==================== */

export async function getReminders() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM reminders ORDER BY is_done ASC, reminder_date ASC, reminder_time ASC;');
}

export async function createReminder({
  title,
  reminder_date,
  reminder_time,
  repeat_daily = 0,
  notification_id = null,
  reminder_type = 'REMINDER',
  pre_alert_minutes = 15,
}) {
  const db = await getDb();
  const safeType = ['REMINDER', 'MEETING', 'CALL'].includes(reminder_type) ? reminder_type : 'REMINDER';
  const res = await db.runAsync(
    `INSERT INTO reminders (title, reminder_date, reminder_time, repeat_daily, is_done, notification_id, reminder_type, pre_alert_minutes)
     VALUES (?, ?, ?, ?, 0, ?, ?, ?);`,
    [
      String(title || '').trim(),
      reminder_date,
      reminder_time,
      repeat_daily ? 1 : 0,
      notification_id,
      safeType,
      Math.max(0, Number(pre_alert_minutes) || 15),
    ]
  );
  return res.lastInsertRowId;
}

export async function updateReminderDone(id, isDone) {
  const db = await getDb();
  await db.runAsync('UPDATE reminders SET is_done = ? WHERE id = ?;', [isDone ? 1 : 0, Number(id)]);
}

export async function updateReminderNotificationId(id, notificationId) {
  const db = await getDb();
  await db.runAsync('UPDATE reminders SET notification_id = ? WHERE id = ?;', [notificationId || null, Number(id)]);
}

export async function deleteReminder(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM reminders WHERE id = ?;', [Number(id)]);
}

/* ==================== STICKY NOTES (100% LOCAL) ==================== */

export async function getStickyNotes() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM sticky_notes ORDER BY is_pinned DESC, sort_order ASC, created_at DESC;');
}

export async function createStickyNote({
  content = '',
  color = '#FEF08A',
  paper_style = 'curled',
  font_size = 'medium',
  font_style = 'handwritten',
  size_preset = 'small_2x2',
  width = 0,
  height = 116,
}) {
  const db = await getDb();
  const maxRow = await db.getFirstAsync('SELECT COALESCE(MAX(sort_order), 0) AS mx FROM sticky_notes;');
  const sortOrder = Number(maxRow?.mx || 0) + 1;
  const presetDims =
    size_preset === 'large_4x2'
      ? { w: 320, h: 190 }
      : size_preset === 'medium_3x2'
        ? { w: 260, h: 155 }
        : { w: 0, h: 120 };
  const finalW = Number(width) > 0 ? Math.max(0, Number(width)) : presetDims.w;
  const finalH = Number(height) > 116 ? Math.max(96, Number(height)) : presetDims.h;
  const res = await db.runAsync(
    `INSERT INTO sticky_notes (content, color, is_pinned, sort_order, created_at, is_done, pos_x, pos_y, paper_style, font_size, font_style, size_preset, width, height)
     VALUES (?, ?, 0, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?, ?);`,
    [
      String(content || ''),
      color,
      sortOrder,
      Date.now(),
      paper_style,
      font_size,
      font_style,
      String(size_preset || 'small_2x2'),
      finalW,
      finalH,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateStickyNote(
  id,
  { content, color, is_pinned, sort_order, is_done, pos_x, pos_y, paper_style, font_size, font_style, size_preset, width, height }
) {
  const db = await getDb();
  const existing = await db.getFirstAsync('SELECT * FROM sticky_notes WHERE id = ?;', [Number(id)]);
  if (!existing) return;
  await db.runAsync(
    `UPDATE sticky_notes
     SET content = ?, color = ?, is_pinned = ?, sort_order = ?, is_done = ?, pos_x = ?, pos_y = ?,
         paper_style = ?, font_size = ?, font_style = ?, size_preset = ?, width = ?, height = ?
     WHERE id = ?;`,
    [
      content !== undefined ? String(content) : existing.content,
      color !== undefined ? String(color) : existing.color,
      is_pinned !== undefined ? (is_pinned ? 1 : 0) : existing.is_pinned,
      sort_order !== undefined ? Number(sort_order) : existing.sort_order,
      is_done !== undefined ? (is_done ? 1 : 0) : Number(existing.is_done || 0),
      pos_x !== undefined ? Number(pos_x) : Number(existing.pos_x || 0),
      pos_y !== undefined ? Number(pos_y) : Number(existing.pos_y || 0),
      paper_style !== undefined ? String(paper_style) : String(existing.paper_style || 'curled'),
      font_size !== undefined ? String(font_size) : String(existing.font_size || 'medium'),
      font_style !== undefined ? String(font_style) : String(existing.font_style || 'handwritten'),
      size_preset !== undefined ? String(size_preset) : String(existing.size_preset || 'small_2x2'),
      width !== undefined ? Math.max(0, Number(width) || 0) : Number(existing.width || 0),
      height !== undefined ? Math.max(96, Number(height) || 116) : Number(existing.height || 116),
      Number(id),
    ]
  );
}

/* ==================== MULTI-WIDGET STICKY NOTE MAPPING ==================== */
export async function getWidgetNoteMap() {
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT * FROM widget_note_map ORDER BY updated_at DESC;');
  return rows || [];
}

export async function getStickyNoteIdForWidget(widgetId) {
  const db = await getDb();
  const row = await db.getFirstAsync(
    'SELECT sticky_note_id FROM widget_note_map WHERE widget_id = ?;',
    [Number(widgetId)]
  );
  return row ? Number(row.sticky_note_id) : null;
}

export async function setWidgetNoteMapping(widgetId, stickyNoteId) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO widget_note_map (widget_id, sticky_note_id, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(widget_id) DO UPDATE SET
       sticky_note_id = excluded.sticky_note_id,
       updated_at = excluded.updated_at;`,
    [Number(widgetId), Number(stickyNoteId), Date.now()]
  );
}

export async function deleteWidgetNoteMapping(widgetId) {
  const db = await getDb();
  await db.runAsync('DELETE FROM widget_note_map WHERE widget_id = ?;', [Number(widgetId)]);
}

export async function deleteStickyNote(id) {
  const db = await getDb();
  const numId = Number(id);
  await db.runAsync('DELETE FROM widget_note_map WHERE sticky_note_id = ?;', [numId]);
  await db.runAsync('DELETE FROM sticky_notes WHERE id = ?;', [numId]);
  await db.runAsync(
    'DELETE FROM widget_note_map WHERE sticky_note_id NOT IN (SELECT id FROM sticky_notes);'
  );
}

/* ==================== VOICE NOTES (100% LOCAL BOOK) ==================== */

export async function getVoiceNotes() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM voice_notes ORDER BY page_number ASC, id ASC;');
}

export async function createVoiceNote({
  title = '',
  content = '',
  mode = 'FULL',
  raw_text = '',
  cleaned_text = '',
} = {}) {
  const db = await getDb();
  const maxRow = await db.getFirstAsync('SELECT COALESCE(MAX(page_number), 0) AS mx FROM voice_notes;');
  const pageNumber = Number(maxRow?.mx || 0) + 1;
  const now = Date.now();
  const safeTitle = String(title || '').trim() || 'Untitled';
  const safeMode = mode === 'HINTS' ? 'HINTS' : 'FULL';
  const safeContent = String(content || '');
  const safeRaw = String(raw_text || safeContent);
  const safeCleaned = String(cleaned_text || safeContent);
  const res = await db.runAsync(
    'INSERT INTO voice_notes (title, content, mode, raw_text, cleaned_text, page_number, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);',
    [safeTitle, safeContent, safeMode, safeRaw, safeCleaned, pageNumber, now, now]
  );
  return res.lastInsertRowId;
}

export async function updateVoiceNote(
  id,
  { title, content, mode, raw_text, cleaned_text } = {}
) {
  const db = await getDb();
  const existing = await db.getFirstAsync('SELECT * FROM voice_notes WHERE id = ?;', [Number(id)]);
  if (!existing) return;
  await db.runAsync(
    'UPDATE voice_notes SET title = ?, content = ?, mode = ?, raw_text = ?, cleaned_text = ?, updated_at = ? WHERE id = ?;',
    [
      title !== undefined ? String(title) : existing.title,
      content !== undefined ? String(content) : existing.content,
      mode !== undefined ? (mode === 'HINTS' ? 'HINTS' : 'FULL') : existing.mode,
      raw_text !== undefined ? String(raw_text) : String(existing.raw_text || existing.content || ''),
      cleaned_text !== undefined ? String(cleaned_text) : String(existing.cleaned_text || existing.content || ''),
      Date.now(),
      Number(id),
    ]
  );
}

export async function deleteVoiceNote(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM voice_notes WHERE id = ?;', [Number(id)]);
}

/* ==================== DELETE MY ACCOUNT (LOCAL WIPE) ==================== */

export async function wipeAllLocalUserData() {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM tasks;');
    await db.runAsync('DELETE FROM work_logs;');
    await db.runAsync('DELETE FROM tracks;');
    await db.runAsync('DELETE FROM reminders;');
    await db.runAsync('DELETE FROM widget_note_map;');
    await db.runAsync('DELETE FROM sticky_notes;');
    await db.runAsync('DELETE FROM voice_notes;');
    await db.runAsync('DELETE FROM exams;');
    await db.runAsync('DELETE FROM exam_topics;');
    await db.runAsync('DELETE FROM daily_reflections;');
    await db.runAsync('DELETE FROM brain_dumps;');
    await db.runAsync('DELETE FROM quote_history;');
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['is_logged_in', 'false']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['user_name', '']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['user_phone', '']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['user_email', '']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['has_completed_onboarding', '0']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['has_completed_tour', '0']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['widget_primary_track', '']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['leisure_today_minutes', '0']);
    // Reset theme back to default Coral Pulse when account is erased
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['theme_mode', 'system']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['color_theme', 'coral']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['custom_accent_hex', '#FF5A36']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['companion_id', 'study_book']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['home_card_style', 'neumorphic']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['home_border_glow', 'subtle']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['home_density', 'spacious']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['cockpit_mode', 'internship']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['home_dock_shape', 'squircle']);
    await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);', ['home_dock_style', 'vibrant']);
  });
}

/* ==================== USER REGISTRY (PRIVACY-SCOPED) ==================== */

export async function upsertUserRegistryEntry(entry) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO user_registry
     (device_id, name, masked_phone, masked_email, phone_hash, account_type, country, state, device_name, os_info, last_active_ts, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      entry.device_id,
      entry.name,
      entry.masked_phone || '—',
      entry.masked_email || '—',
      entry.phone_hash || '',
      entry.account_type || 'PRIMARY',
      entry.country || 'India',
      entry.state || 'Tamil Nadu',
      entry.device_name || 'Unknown Device',
      entry.os_info || '',
      Number(entry.last_active_ts) || Date.now(),
      entry.sync_status === 'SYNCED' ? 'SYNCED' : 'PENDING',
    ]
  );
}

export async function getPendingUserRegistryEntries() {
  const db = await getDb();
  return db.getAllAsync("SELECT * FROM user_registry WHERE sync_status != 'SYNCED' OR sync_status IS NULL;");
}

export async function markUserRegistrySynced(deviceIds = []) {
  if (!deviceIds || deviceIds.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of deviceIds) {
      await db.runAsync("UPDATE user_registry SET sync_status = 'SYNCED' WHERE device_id = ?;", [String(id)]);
    }
  });
}

export async function mergeRemoteUserRegistryEntries(entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) return 0;
  const db = await getDb();
  let merged = 0;
  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      if (!entry?.device_id) continue;
      const existing = await db.getFirstAsync(
        'SELECT last_active_ts, sync_status FROM user_registry WHERE device_id = ?;',
        [String(entry.device_id)]
      );
      if (
        existing &&
        existing.sync_status === 'PENDING' &&
        Number(existing.last_active_ts || 0) > Number(entry.last_active_ts || 0)
      ) {
        continue;
      }
      await db.runAsync(
        `INSERT OR REPLACE INTO user_registry
         (device_id, name, masked_phone, masked_email, phone_hash, account_type, country, state, device_name, os_info, last_active_ts, sync_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED');`,
        [
          String(entry.device_id),
          String(entry.name || 'User'),
          entry.masked_phone || '—',
          entry.masked_email || '—',
          entry.phone_hash || '',
          entry.account_type || 'PRIMARY',
          entry.country || 'India',
          entry.state || 'Tamil Nadu',
          entry.device_name || 'Unknown Device',
          entry.os_info || '',
          Number(entry.last_active_ts) || Date.now(),
        ]
      );
      merged += 1;
    }
  });
  return merged;
}

export async function getPendingDevAccounts() {
  const db = await getDb();
  return db.getAllAsync("SELECT * FROM dev_accounts WHERE sync_status != 'SYNCED' OR sync_status IS NULL;");
}

export async function markDevAccountsSynced(ids = []) {
  if (!ids || ids.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      await db.runAsync("UPDATE dev_accounts SET sync_status = 'SYNCED' WHERE id = ?;", [Number(id)]);
    }
  });
}

export async function getPendingSyncCounts() {
  const db = await getDb();
  const userRow = await db.getFirstAsync(
    "SELECT COUNT(*) AS cnt FROM user_registry WHERE sync_status != 'SYNCED' OR sync_status IS NULL;"
  );
  const devRow = await db.getFirstAsync(
    "SELECT COUNT(*) AS cnt FROM dev_accounts WHERE sync_status != 'SYNCED' OR sync_status IS NULL;"
  );
  const pendingUsers = Number(userRow?.cnt || 0);
  const pendingDevs = Number(devRow?.cnt || 0);
  return {
    pendingUsers,
    pendingDevs,
    totalPending: pendingUsers + pendingDevs,
  };
}

export async function findPrimaryUserByPhoneHash(phoneHash) {
  if (!phoneHash) return null;
  const db = await getDb();
  return db.getFirstAsync(
    "SELECT * FROM user_registry WHERE phone_hash = ? AND account_type = 'PRIMARY' LIMIT 1;",
    [String(phoneHash)]
  );
}

export async function getUserRegistryEntries() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM user_registry ORDER BY last_active_ts DESC;');
}

export async function deleteUserRegistryEntry(deviceId) {
  const db = await getDb();
  await db.runAsync('DELETE FROM user_registry WHERE device_id = ?;', [String(deviceId)]);
}

/* ==================== SETTINGS ==================== */

export async function getAllSettings() {
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT key, value FROM app_settings;');
  const map = { ...DEFAULT_SETTINGS };
  rows.forEach((r) => {
    map[r.key] = r.value;
  });
  return map;
}

export async function setSetting(key, value) {
  devBus.emit('db.write', { sql: `setting ${String(key)}`.slice(0, 40) });
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
    [String(key), String(value)]
  );
}

/* ==================== TRACKS ==================== */

export async function getTracks(includeArchived = false) {
  const db = await getDb();
  const sql = includeArchived
    ? 'SELECT * FROM tracks ORDER BY sort_order ASC, id ASC;'
    : 'SELECT * FROM tracks WHERE is_archived = 0 ORDER BY sort_order ASC, id ASC;';
  return db.getAllAsync(sql);
}

export async function createTrack({
  name,
  color_hex = '#FF5A36',
  icon_name = 'bulb-outline',
  goal_type = 'GOAL',
  target_minutes = 300,
  period = 'WEEKLY',
}) {
  const db = await getDb();
  const maxRow = await db.getFirstAsync('SELECT COALESCE(MAX(sort_order), 0) AS mx FROM tracks;');
  const sortOrder = Number(maxRow?.mx || 0) + 1;
  const res = await db.runAsync(
    `INSERT INTO tracks (name, color_hex, icon_name, goal_type, target_minutes, period, is_archived, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?);`,
    [name.trim(), color_hex, icon_name, goal_type, Math.max(1, Number(target_minutes) || 60), period, sortOrder]
  );
  return res.lastInsertRowId;
}

export async function updateTrack(id, updates) {
  const db = await getDb();
  await db.runAsync(
    `UPDATE tracks
     SET name = ?, color_hex = ?, icon_name = ?, goal_type = ?, target_minutes = ?, period = ?, is_archived = ?
     WHERE id = ?;`,
    [
      updates.name.trim(),
      updates.color_hex,
      updates.icon_name || 'bulb-outline',
      updates.goal_type || 'GOAL',
      Math.max(1, Number(updates.target_minutes) || 60),
      updates.period || 'WEEKLY',
      updates.is_archived ? 1 : 0,
      Number(id),
    ]
  );
}

export async function deleteTrack(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM tracks WHERE id = ?;', [Number(id)]);
}

/* ==================== SCHEDULE PRESETS ==================== */

export async function getPresets() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM schedule_presets ORDER BY id ASC;');
}

export async function setActivePreset(id) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE schedule_presets SET is_active = 0;');
    await db.runAsync('UPDATE schedule_presets SET is_active = 1 WHERE id = ?;', [Number(id)]);
  });
}

export async function createPreset(name) {
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO schedule_presets (name, is_active) VALUES (?, 0);',
    [name.trim()]
  );
  return res.lastInsertRowId;
}

export async function updatePreset(id, name) {
  const db = await getDb();
  await db.runAsync('UPDATE schedule_presets SET name = ? WHERE id = ?;', [name.trim(), Number(id)]);
}

export async function deletePreset(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM schedule_presets WHERE id = ?;', [Number(id)]);
}

/* ==================== TASKS ==================== */

export async function getAllTasks() {
  const db = await getDb();
  return db.getAllAsync(
    'SELECT * FROM tasks ORDER BY scheduled_date ASC, due_time ASC, id DESC;'
  );
}

export async function createTask({
  track_id,
  title,
  scheduled_date,
  visible_from_time,
  due_time,
  from_time,
  to_time,
  pre_alert_minutes = 15,
  task_type = 'NORMAL',
  end_date = '',
  routine_group = '',
  priority = 1,
  pin_to_widget = 0,
  is_mit = 0,
  cognitive_load = 'DEEP',
}) {
  const db = await getDb();
  const end = to_time || due_time || '18:00';
  const start = from_time || visible_from_time || subtractMinutesFromHHMM(end, 60);
  const safeType = task_type === 'ROUTINE' ? 'ROUTINE' : 'NORMAL';
  const safeLoad = cognitive_load === 'LIGHT' ? 'LIGHT' : 'DEEP';
  const res = await db.runAsync(
    `INSERT INTO tasks
     (track_id, title, scheduled_date, visible_from_time, due_time, from_time, to_time, pre_alert_minutes, task_type, end_date, routine_group, attendance_status, priority, pin_to_widget, is_mit, cognitive_load, is_completed, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, 0, NULL);`,
    [
      Number(track_id),
      title.trim(),
      scheduled_date || formatDateYYYYMMDD(new Date()),
      start,
      end,
      start,
      end,
      Math.max(0, Number(pre_alert_minutes) || 15),
      safeType,
      String(end_date || '').trim(),
      String(routine_group || '').trim(),
      Number(priority) === 2 ? 2 : 1,
      pin_to_widget ? 1 : 0,
      is_mit ? 1 : 0,
      safeLoad,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateTask(id, updates) {
  const db = await getDb();
  const end = updates.to_time || updates.due_time || '18:00';
  const start = updates.from_time || updates.visible_from_time || subtractMinutesFromHHMM(end, 60);
  const safeType = updates.task_type === 'ROUTINE' ? 'ROUTINE' : 'NORMAL';
  const safeLoad = updates.cognitive_load === 'LIGHT' ? 'LIGHT' : 'DEEP';
  await db.runAsync(
    `UPDATE tasks
     SET track_id = ?, title = ?, scheduled_date = ?, visible_from_time = ?, due_time = ?,
         from_time = ?, to_time = ?, pre_alert_minutes = ?, task_type = ?, end_date = ?, routine_group = ?,
         priority = ?, pin_to_widget = ?, is_mit = ?, cognitive_load = ?
     WHERE id = ?;`,
    [
      Number(updates.track_id),
      updates.title.trim(),
      updates.scheduled_date,
      start,
      end,
      start,
      end,
      Math.max(0, Number(updates.pre_alert_minutes) || 15),
      safeType,
      String(updates.end_date || '').trim(),
      String(updates.routine_group || '').trim(),
      Number(updates.priority) === 2 ? 2 : 1,
      updates.pin_to_widget ? 1 : 0,
      updates.is_mit ? 1 : 0,
      safeLoad,
      Number(id),
    ]
  );
}

export async function toggleTaskMit(id, nextMit) {
  const db = await getDb();
  await db.runAsync('UPDATE tasks SET is_mit = ? WHERE id = ?;', [nextMit ? 1 : 0, Number(id)]);
}

export async function completeTask(id) {
  const db = await getDb();
  await db.runAsync(
    "UPDATE tasks SET is_completed = 1, status = 'COMPLETED', attendance_status = 'COMPLETED', completed_at = ? WHERE id = ?;",
    [Date.now(), Number(id)]
  );
  await setSetting('smiley_mood', 'heart');
}

export async function uncompleteTask(id) {
  const db = await getDb();
  await db.runAsync(
    "UPDATE tasks SET is_completed = 0, status = 'PENDING', attendance_status = 'PENDING', completed_at = NULL WHERE id = ?;",
    [Number(id)]
  );
}

export async function markTaskAttendance(id, status = 'COMPLETED') {
  const db = await getDb();
  if (status === 'COMPLETED') {
    await db.runAsync(
      "UPDATE tasks SET is_completed = 1, status = 'COMPLETED', attendance_status = 'COMPLETED', completed_at = ? WHERE id = ?;",
      [Date.now(), Number(id)]
    );
    await setSetting('smiley_mood', 'heart');
  } else if (status === 'ABSENT') {
    await db.runAsync(
      "UPDATE tasks SET is_completed = 0, status = 'ABSENT', attendance_status = 'ABSENT', completed_at = NULL WHERE id = ?;",
      [Number(id)]
    );
    await setSetting('smiley_mood', 'sad');
  } else {
    await db.runAsync(
      "UPDATE tasks SET is_completed = 0, status = 'PENDING', attendance_status = 'PENDING', completed_at = NULL WHERE id = ?;",
      [Number(id)]
    );
  }
}

export async function completeWidgetItem(rawId) {
  const db = await getDb();
  const strId = String(rawId || '');
  if (strId.startsWith('rem_')) {
    const remId = Number(strId.slice(4));
    await db.runAsync(
      "UPDATE reminders SET is_done = 1, status = 'COMPLETED' WHERE id = ?;",
      [remId]
    );
  } else {
    await db.runAsync(
      "UPDATE tasks SET is_completed = 1, status = 'COMPLETED', attendance_status = 'COMPLETED', completed_at = ? WHERE id = ?;",
      [Date.now(), Number(strId)]
    );
  }
  await setSetting('smiley_mood', 'heart');
}

export async function missWidgetItem(rawId) {
  const db = await getDb();
  const strId = String(rawId || '');
  if (strId.startsWith('rem_')) {
    const remId = Number(strId.slice(4));
    await db.runAsync(
      "UPDATE reminders SET is_done = 0, status = 'ABSENT' WHERE id = ?;",
      [remId]
    );
  } else {
    await db.runAsync(
      "UPDATE tasks SET is_completed = 0, status = 'ABSENT', attendance_status = 'ABSENT', completed_at = NULL WHERE id = ?;",
      [Number(strId)]
    );
  }
  await setSetting('smiley_mood', 'sad');
}

export async function combineTasksIntoRoutine(taskIds = [], routineName = 'Daily Routine') {
  if (!Array.isArray(taskIds) || taskIds.length === 0) return 0;
  const db = await getDb();
  const cleanName = String(routineName || '').trim() || 'Daily Routine';
  await db.withTransactionAsync(async () => {
    for (const id of taskIds) {
      await db.runAsync(
        "UPDATE tasks SET task_type = 'ROUTINE', routine_group = ?, end_date = '' WHERE id = ?;",
        [cleanName, Number(id)]
      );
    }
  });
  return taskIds.length;
}

export async function stopRoutineByName(routineName) {
  const cleanName = String(routineName || '').trim();
  if (!cleanName) return;
  const db = await getDb();
  await db.runAsync(
    "UPDATE tasks SET task_type = 'NORMAL', routine_group = '' WHERE routine_group = ?;",
    [cleanName]
  );
}

export async function autoMarkOverdueTasksAbsent(todayStr, currentTimeStr) {
  const db = await getDb();
  const cutoff = addMinutesToHHMM(currentTimeStr, 0);
  const rows = await db.getAllAsync(
    "SELECT id, due_time, to_time, scheduled_date, end_date, task_type FROM tasks WHERE is_completed = 0 AND (attendance_status = 'PENDING' OR attendance_status IS NULL);"
  );
  let changed = 0;
  for (const row of rows) {
    const isTodayNormal =
      row.task_type !== 'ROUTINE' &&
      row.scheduled_date <= todayStr &&
      (!row.end_date || todayStr <= row.end_date);
    const isRoutine = row.task_type === 'ROUTINE';
    if (!isTodayNormal && !isRoutine) continue;
    const endT = row.to_time || row.due_time || '23:59';
    const checkCutoff = addMinutesToHHMM(endT, 15);
    if (checkCutoff > endT && cutoff >= checkCutoff) {
      await db.runAsync("UPDATE tasks SET status = 'ABSENT', attendance_status = 'ABSENT' WHERE id = ?;", [Number(row.id)]);
      changed += 1;
    }
  }
  if (changed > 0) {
    await setSetting('smiley_mood', 'sad');
  }
  return changed;
}

export async function deleteTask(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM tasks WHERE id = ?;', [Number(id)]);
}

export async function bulkInsertTasks(taskList = []) {
  const db = await getDb();
  let inserted = 0;
  await db.withTransactionAsync(async () => {
    for (const tk of taskList) {
      await db.runAsync(
        `INSERT INTO tasks (track_id, title, scheduled_date, visible_from_time, due_time, priority, pin_to_widget, is_completed, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL);`,
        [
          Number(tk.track_id),
          String(tk.title).trim(),
          tk.scheduled_date,
          tk.visible_from_time,
          tk.due_time,
          Number(tk.priority) === 2 ? 2 : 1,
          tk.pin_to_widget ? 1 : 0,
        ]
      );
      inserted += 1;
    }
  });
  return inserted;
}

/* ==================== WORK LOGS & TIMESTAMP TIMER ==================== */

export async function getAllWorkLogs(limit = 500) {
  const db = await getDb();
  if (Number(limit) > 0) {
    return db.getAllAsync(
      'SELECT * FROM work_logs ORDER BY start_ts DESC, id DESC LIMIT ?;',
      [Number(limit)]
    );
  }
  return db.getAllAsync('SELECT * FROM work_logs ORDER BY start_ts DESC, id DESC;');
}

export async function updateWorkLogNote(logId, note = '') {
  const db = await getDb();
  await db.runAsync('UPDATE work_logs SET note = ? WHERE id = ?;', [
    String(note || '').trim(),
    Number(logId),
  ]);
}

/* ==================== BRAIN DUMP INBOX (THINKING KIT) ==================== */

export async function getBrainDumps() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM brain_dumps WHERE is_triaged = 0 ORDER BY created_at DESC LIMIT 40;');
}

export async function addBrainDump(text = '') {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO brain_dumps (text, is_triaged, created_at) VALUES (?, 0, ?);',
    [clean, Date.now()]
  );
  return res.lastInsertRowId;
}

export async function deleteBrainDump(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM brain_dumps WHERE id = ?;', [Number(id)]);
}

export async function getActiveTimer() {
  const db = await getDb();
  return db.getFirstAsync(
    'SELECT * FROM work_logs WHERE end_ts IS NULL ORDER BY start_ts DESC LIMIT 1;'
  );
}

export async function startTimer(trackId, note = '') {
  const db = await getDb();
  const existing = await getActiveTimer();
  if (existing) {
    await stopTimer(existing.id, existing.note || '');
  }
  const startTs = Date.now();
  const res = await db.runAsync(
    `INSERT INTO work_logs (track_id, start_ts, end_ts, duration_minutes, note, is_manual)
     VALUES (?, ?, NULL, 0, ?, 0);`,
    [Number(trackId), startTs, note]
  );
  return {
    id: res.lastInsertRowId,
    track_id: Number(trackId),
    start_ts: startTs,
    end_ts: null,
    duration_minutes: 0,
    note,
  };
}

export async function stopTimer(timerId, note = '') {
  const db = await getDb();
  const row = timerId
    ? await db.getFirstAsync('SELECT * FROM work_logs WHERE id = ?;', [Number(timerId)])
    : await getActiveTimer();
  if (!row) return null;

  const endTs = Date.now();
  const durationMinutes = Math.max(1, Math.round((endTs - Number(row.start_ts)) / 60000));
  await db.runAsync(
    'UPDATE work_logs SET end_ts = ?, duration_minutes = ?, note = ? WHERE id = ?;',
    [endTs, durationMinutes, note || row.note || '', Number(row.id)]
  );
  return { ...row, end_ts: endTs, duration_minutes: durationMinutes };
}

export async function addManualWorkLog({
  track_id,
  dateStr,
  duration_minutes,
  note = '',
  start_time = '10:00',
}) {
  const db = await getDb();
  const dStr = dateStr || formatDateYYYYMMDD(new Date());
  const [y, m, d] = dStr.split('-').map(Number);
  const [hh, mm] = String(start_time || '10:00').split(':').map(Number);
  const startTs = new Date(y, (m || 1) - 1, d || 1, hh || 10, mm || 0).getTime();
  const mins = Math.max(1, Math.round(Number(duration_minutes) || 30));
  const endTs = startTs + mins * 60000;

  const res = await db.runAsync(
    `INSERT INTO work_logs (track_id, start_ts, end_ts, duration_minutes, note, is_manual)
     VALUES (?, ?, ?, ?, ?, 1);`,
    [Number(track_id), startTs, endTs, mins, note.trim()]
  );
  return res.lastInsertRowId;
}

export async function deleteWorkLog(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM work_logs WHERE id = ?;', [Number(id)]);
}

/* ==================== BACKUP & RESTORE ==================== */

export async function exportFullWorkspace() {
  const [tracks, schedule_presets, tasks, work_logs, app_settings] = await Promise.all([
    getTracks(true),
    getPresets(),
    getAllTasks(),
    getAllWorkLogs(0),
    getAllSettings(),
  ]);
  return {
    app: 'AMG Focus Flow',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      tracks,
      schedule_presets,
      tasks,
      work_logs,
      app_settings,
    },
  };
}

export async function restoreFullWorkspace(backupPayload) {
  const data = backupPayload?.data || backupPayload;
  if (!data || !Array.isArray(data.tracks)) {
    throw new Error('Invalid backup file format: missing tracks array.');
  }
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.execAsync('PRAGMA foreign_keys = OFF;');
    await db.runAsync('DELETE FROM tasks;');
    await db.runAsync('DELETE FROM work_logs;');
    await db.runAsync('DELETE FROM schedule_presets;');
    await db.runAsync('DELETE FROM tracks;');
    await db.runAsync('DELETE FROM app_settings;');

    for (const tr of data.tracks) {
      await db.runAsync(
        `INSERT INTO tracks (id, name, color_hex, icon_name, goal_type, target_minutes, period, is_archived, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [tr.id, tr.name, tr.color_hex, tr.icon_name, tr.goal_type || 'GOAL', tr.target_minutes, tr.period || 'WEEKLY', tr.is_archived ? 1 : 0, tr.sort_order || 0]
      );
    }
    for (const p of data.schedule_presets || []) {
      await db.runAsync(
        'INSERT INTO schedule_presets (id, name, is_active) VALUES (?, ?, ?);',
        [p.id, p.name, p.is_active ? 1 : 0]
      );
    }
    for (const tk of data.tasks || []) {
      await db.runAsync(
        `INSERT INTO tasks (id, track_id, title, scheduled_date, visible_from_time, due_time, priority, pin_to_widget, is_completed, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [tk.id, tk.track_id, tk.title, tk.scheduled_date, tk.visible_from_time, tk.due_time, tk.priority || 1, tk.pin_to_widget ? 1 : 0, tk.is_completed ? 1 : 0, tk.completed_at || null]
      );
    }
    for (const lg of data.work_logs || []) {
      await db.runAsync(
        `INSERT INTO work_logs (id, track_id, start_ts, end_ts, duration_minutes, note, is_manual)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [lg.id, lg.track_id, lg.start_ts, lg.end_ts || null, lg.duration_minutes || 0, lg.note || '', lg.is_manual ? 1 : 0]
      );
    }
    const settingsObj = data.app_settings || {};
    for (const [k, v] of Object.entries(settingsObj)) {
      await db.runAsync(
        'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
        [String(k), String(v)]
      );
    }
    await db.execAsync('PRAGMA foreign_keys = ON;');
  });
}

/* ==================== PER-APP CUSTOM TIMERS ==================== */
export async function getAppTimers() {
  const db = await getDb();
  const rows = await db.getAllAsync(
    'SELECT * FROM app_timers ORDER BY is_enabled DESC, app_name ASC;'
  );
  return rows || [];
}

export async function upsertAppTimer({
  package_name,
  app_name,
  limit_minutes = 5,
  is_enabled = 1,
  cooldown_minutes = 10,
  last_nudged_at = undefined,
}) {
  const db = await getDb();
  const pkg = String(package_name || '').trim();
  if (!pkg) return null;
  const label = String(app_name || pkg.split('.').pop() || 'App').trim();
  const limit = Math.max(1, Math.min(240, Math.round(Number(limit_minutes) || 5)));
  const enabled = is_enabled ? 1 : 0;
  const cooldown = Math.max(1, Math.min(120, Math.round(Number(cooldown_minutes) || 10)));

  if (last_nudged_at !== undefined) {
    await db.runAsync(
      `INSERT INTO app_timers (package_name, app_name, limit_minutes, is_enabled, cooldown_minutes, last_nudged_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(package_name) DO UPDATE SET
         app_name = excluded.app_name,
         limit_minutes = excluded.limit_minutes,
         is_enabled = excluded.is_enabled,
         cooldown_minutes = excluded.cooldown_minutes,
         last_nudged_at = excluded.last_nudged_at;`,
      [pkg, label, limit, enabled, cooldown, Math.max(0, Number(last_nudged_at) || 0)]
    );
  } else {
    await db.runAsync(
      `INSERT INTO app_timers (package_name, app_name, limit_minutes, is_enabled, cooldown_minutes, last_nudged_at)
       VALUES (?, ?, ?, ?, ?, 0)
       ON CONFLICT(package_name) DO UPDATE SET
         app_name = excluded.app_name,
         limit_minutes = excluded.limit_minutes,
         is_enabled = excluded.is_enabled,
         cooldown_minutes = excluded.cooldown_minutes;`,
      [pkg, label, limit, enabled, cooldown]
    );
  }
  return db.getFirstAsync('SELECT * FROM app_timers WHERE package_name = ?;', [pkg]);
}

export async function toggleAppTimer(packageName, isEnabled) {
  const db = await getDb();
  const pkg = String(packageName || '').trim();
  if (!pkg) return;
  await db.runAsync(
    'UPDATE app_timers SET is_enabled = ? WHERE package_name = ?;',
    [isEnabled ? 1 : 0, pkg]
  );
}

export async function updateAppTimerLastNudged(packageName, timestampMs) {
  const db = await getDb();
  const pkg = String(packageName || '').trim();
  if (!pkg) return;
  const ts = Math.max(0, Number(timestampMs) || Date.now());
  await db.runAsync(
    'UPDATE app_timers SET last_nudged_at = ? WHERE package_name = ?;',
    [ts, pkg]
  );
}

export async function deleteAppTimer(packageName) {
  const db = await getDb();
  const pkg = String(packageName || '').trim();
  if (!pkg) return;
  await db.runAsync('DELETE FROM app_timers WHERE package_name = ?;', [pkg]);
}

/* ==================== EXAM PREP, SYLLABUS TRACKER & SPACED REVISION ==================== */

function computeDaysLeft(examDateStr, todayDate = new Date()) {
  if (!examDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(examDateStr).trim())) return 0;
  const [y, m, d] = String(examDateStr).trim().split('-').map(Number);
  const startToday = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate()).getTime();
  const targetTs = new Date(y, (m || 1) - 1, d || 1).getTime();
  return Math.ceil((targetTs - startToday) / 86400000);
}

export async function getExamsWithTopics() {
  const db = await getDb();
  const [exams, topics] = await Promise.all([
    db.getAllAsync('SELECT * FROM exams ORDER BY exam_date ASC, id ASC;'),
    db.getAllAsync('SELECT * FROM exam_topics ORDER BY id ASC;'),
  ]);
  const byExam = {};
  (topics || []).forEach((tp) => {
    const eid = Number(tp.exam_id);
    if (!byExam[eid]) byExam[eid] = [];
    byExam[eid].push(tp);
  });
  const now = new Date();
  return (exams || []).map((ex) => {
    const list = byExam[Number(ex.id)] || [];
    const totalTopics = list.length;
    const completedTopics = list.filter((t) => Number(t.is_completed) === 1).length;
    const readinessPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    return {
      ...ex,
      topics: list,
      totalTopics,
      completedTopics,
      readinessPct,
      daysLeft: computeDaysLeft(ex.exam_date, now),
    };
  });
}

export async function createExam({ title, exam_date, initialTopics = [] }) {
  const db = await getDb();
  const cleanTitle = String(title || '').trim() || 'Upcoming Exam';
  const cleanDate = String(exam_date || formatDateYYYYMMDD(new Date())).trim();
  const res = await db.runAsync(
    'INSERT INTO exams (title, exam_date, created_at) VALUES (?, ?, ?);',
    [cleanTitle, cleanDate, Date.now()]
  );
  const examId = res.lastInsertRowId;
  const validTopics = (Array.isArray(initialTopics) ? initialTopics : [])
    .map((t) => String(t || '').trim())
    .filter(Boolean);
  for (const tp of validTopics) {
    await db.runAsync(
      'INSERT INTO exam_topics (exam_id, title, is_completed, completed_at) VALUES (?, ?, 0, NULL);',
      [examId, tp]
    );
  }
  return examId;
}

export async function deleteExam(examId) {
  const db = await getDb();
  await db.runAsync('DELETE FROM exam_topics WHERE exam_id = ?;', [Number(examId)]);
  await db.runAsync('DELETE FROM exams WHERE id = ?;', [Number(examId)]);
}

export async function addExamTopic(examId, title) {
  const db = await getDb();
  const clean = String(title || '').trim();
  if (!clean) return null;
  const res = await db.runAsync(
    'INSERT INTO exam_topics (exam_id, title, is_completed, completed_at) VALUES (?, ?, 0, NULL);',
    [Number(examId), clean]
  );
  return res.lastInsertRowId;
}

export async function toggleExamTopicCompleted(topicId, nextCompleted) {
  const db = await getDb();
  const isComp = nextCompleted ? 1 : 0;
  const ts = isComp ? Date.now() : null;
  await db.runAsync(
    'UPDATE exam_topics SET is_completed = ?, completed_at = ? WHERE id = ?;',
    [isComp, ts, Number(topicId)]
  );
  const topic = await db.getFirstAsync('SELECT * FROM exam_topics WHERE id = ?;', [Number(topicId)]);
  const exam = topic
    ? await db.getFirstAsync('SELECT * FROM exams WHERE id = ?;', [Number(topic.exam_id)])
    : null;
  return { topic, exam };
}

export async function deleteExamTopic(topicId) {
  const db = await getDb();
  await db.runAsync('DELETE FROM exam_topics WHERE id = ?;', [Number(topicId)]);
}

/* ==================== 10-SECOND DAILY REFLECTIONS ==================== */

export async function upsertDailyReflection(dateStr, moodRating, note = '') {
  const db = await getDb();
  const cleanDate = String(dateStr || formatDateYYYYMMDD(new Date())).trim();
  const safeMood = ['STRONG', 'OKAY', 'DISTRACTED'].includes(moodRating) ? moodRating : 'OKAY';
  await db.runAsync(
    `INSERT INTO daily_reflections (reflection_date, mood_rating, note, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(reflection_date) DO UPDATE SET
       mood_rating = excluded.mood_rating,
       note = excluded.note,
       created_at = excluded.created_at;`,
    [cleanDate, safeMood, String(note || ''), Date.now()]
  );
}

export async function getRecentReflections(limit = 30) {
  const db = await getDb();
  const rows = await db.getAllAsync(
    'SELECT * FROM daily_reflections ORDER BY reflection_date DESC LIMIT ?;',
    [Math.max(1, Number(limit) || 30)]
  );
  return rows || [];
}

/* ==================== STRICT FOCUS LOCK (TEMP 1-MIN APP TIMERS) ==================== */

export async function activateStrictFocusLockInDb() {
  const db = await getDb();
  const activeFlag = await db.getFirstAsync("SELECT value FROM app_settings WHERE key = 'strict_focus_lock_active';");
  if (activeFlag?.value === '1') return;
  const timers = await db.getAllAsync('SELECT package_name, limit_minutes, cooldown_minutes FROM app_timers WHERE is_enabled = 1;');
  await setSetting('strict_focus_backup_limits_json', JSON.stringify(timers || []));
  await setSetting('strict_focus_lock_active', '1');
  await db.runAsync('UPDATE app_timers SET limit_minutes = 1, cooldown_minutes = 2 WHERE is_enabled = 1;');
}

export async function restoreStrictFocusLockInDb() {
  const db = await getDb();
  const backupRow = await db.getFirstAsync("SELECT value FROM app_settings WHERE key = 'strict_focus_backup_limits_json';");
  if (backupRow?.value) {
    try {
      const list = JSON.parse(backupRow.value);
      if (Array.isArray(list)) {
        for (const item of list) {
          await db.runAsync(
            'UPDATE app_timers SET limit_minutes = ?, cooldown_minutes = ? WHERE package_name = ?;',
            [
              Math.max(1, Number(item.limit_minutes) || 5),
              Math.max(1, Number(item.cooldown_minutes) || 10),
              String(item.package_name),
            ]
          );
        }
      }
    } catch {
      // ignore malformed backup
    }
  }
  await setSetting('strict_focus_backup_limits_json', '');
  await setSetting('strict_focus_lock_active', '0');
}

export { addMinutesToHHMM, getDb };
