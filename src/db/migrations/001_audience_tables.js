/**
 * Migration 001 — Additive, idempotent Dual-Audience offline SQLite tables (PROJECT_SPEC §1).
 * Local-only: cloud sync is intentionally untouched.
 */
export async function run001AudienceTables(db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS recurring_schedule (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      day_of_week INTEGER NOT NULL DEFAULT 1,
      start_time TEXT NOT NULL DEFAULT '09:00',
      end_time TEXT NOT NULL DEFAULT '10:00',
      room_or_link TEXT NOT NULL DEFAULT '',
      instructor_or_host TEXT NOT NULL DEFAULT '',
      audience_tag TEXT NOT NULL DEFAULT 'work',
      priority_tag TEXT NOT NULL DEFAULT 'deep_work',
      alert_enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deadlines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      due_date TEXT NOT NULL,
      due_time TEXT NOT NULL DEFAULT '18:00',
      category TEXT NOT NULL DEFAULT 'assignment',
      audience_tag TEXT NOT NULL DEFAULT 'student',
      weight REAL NOT NULL DEFAULT 1,
      readiness_pct INTEGER NOT NULL DEFAULT 0,
      priority_tag TEXT NOT NULL DEFAULT 'urgent',
      is_completed INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_plan_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      deadline_id INTEGER,
      schedule_id INTEGER,
      planned_date TEXT NOT NULL,
      start_time TEXT NOT NULL DEFAULT '18:00',
      end_time TEXT NOT NULL DEFAULT '19:00',
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      block_type TEXT NOT NULL DEFAULT 'revision',
      priority_tag TEXT NOT NULL DEFAULT 'deep_work',
      status TEXT NOT NULL DEFAULT 'PLANNED',
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_recurring_schedule_day
      ON recurring_schedule (day_of_week, start_time);

    CREATE INDEX IF NOT EXISTS idx_deadlines_due
      ON deadlines (due_date, is_completed);

    CREATE INDEX IF NOT EXISTS idx_study_plan_blocks_date
      ON study_plan_blocks (planned_date, status);
  `);
}
