/**
 * Dual-Audience Mode helpers (Student | Working Pro | Hybrid) & Work-Hours Boundary.
 * Unifies legacy `cockpit_mode` (`internship`, `zen`, `student`) with `audience_mode`.
 */
export const AUDIENCE_MODE_LIST = [
  {
    key: 'student',
    label: 'Student',
    short: 'Student',
    icon: 'school-outline',
    subtitle: 'Classes & Exams, study blocks & exam readiness',
  },
  {
    key: 'working_pro',
    label: 'Working Pro',
    short: 'Work Pro',
    icon: 'briefcase-outline',
    subtitle: 'Meetings & Deadlines, focus sprints & work-hours boundary',
  },
  {
    key: 'hybrid',
    label: 'Hybrid',
    short: 'Hybrid',
    icon: 'layers-outline',
    subtitle: 'Unified balance of classes, meetings & deadlines',
  },
];

function mapRawKey(raw) {
  const k = String(raw || '').trim().toLowerCase();
  if (k === 'student') return 'student';
  if (k === 'working_pro' || k === 'internship' || k === 'pro' || k === 'work') {
    return 'working_pro';
  }
  if (k === 'hybrid' || k === 'zen') return 'hybrid';
  return '';
}

/**
 * Resolves `audience_mode` from either a `settings` object or a raw mode string.
 * Maps legacy `cockpit_mode`: internship → working_pro, zen → hybrid, student → student.
 */
export function resolveAudienceMode(settingsOrRaw) {
  if (settingsOrRaw && typeof settingsOrRaw === 'object') {
    const explicit = mapRawKey(settingsOrRaw.audience_mode);
    if (explicit) return explicit;
    const legacy = mapRawKey(settingsOrRaw.cockpit_mode);
    if (legacy) return legacy;
    return 'hybrid';
  }
  return mapRawKey(settingsOrRaw) || 'hybrid';
}

/**
 * Maps an audience mode to the safe legacy `cockpit_mode` value.
 * Intentionally avoids writing `'zen'` so HomeScreen doesn't collapse into Zen single-card mode.
 */
export function audienceToCockpitMode(mode) {
  return resolveAudienceMode(mode) === 'student' ? 'student' : 'internship';
}

export function getAudienceModeLabels(settingsOrMode = 'hybrid') {
  const mode = resolveAudienceMode(settingsOrMode);
  if (mode === 'student') {
    return {
      mode,
      scheduleTitle: 'Classes & Exams',
      focusTitle: 'Study Blocks',
      milestoneTitle: 'Exam Countdown',
      quickVoiceHint: 'Task, Revision or Voice Note',
    };
  }
  if (mode === 'working_pro') {
    return {
      mode,
      scheduleTitle: 'Meetings & Deadlines',
      focusTitle: 'Focus Sprints',
      milestoneTitle: 'Project Milestones',
      quickVoiceHint: 'Action Item, Task or Voice Note',
    };
  }
  return {
    mode: 'hybrid',
    scheduleTitle: 'Classes, Meetings & Deadlines',
    focusTitle: 'Study & Focus Blocks',
    milestoneTitle: 'Exams & Milestones',
    quickVoiceHint: 'Task, Action Item or Voice Note',
  };
}

function parseHHMMToMinutes(val, fallbackMin) {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.getHours() * 60 + val.getMinutes();
  }
  const s = String(val || '').trim();
  const m = s.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!m) return fallbackMin;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function isTimeWithinWorkHours(hhmmOrDate, settings = {}) {
  const curMin = parseHHMMToMinutes(hhmmOrDate, new Date().getHours() * 60 + new Date().getMinutes());
  const startMin = parseHHMMToMinutes(settings?.work_hours_start || '09:00', 9 * 60);
  const endMin = parseHHMMToMinutes(settings?.work_hours_end || '18:00', 18 * 60);
  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return curMin >= startMin && curMin <= endMin;
  }
  // Overnight shift (e.g. 22:00 – 06:00)
  return curMin >= startMin || curMin <= endMin;
}

/**
 * Returns true when a non-urgent work alert should be suppressed outside work hours.
 * Urgent alerts (priority >= 2, priority_tag === 'urgent', or containing "urgent") and
 * student-tagged items / Student mode are never suppressed.
 */
export function shouldSuppressNonUrgentWorkAlert(
  item = {},
  settings = {},
  fireDateOrHHMM = new Date()
) {
  if (String(settings?.work_hours_boundary_enabled ?? 'false') !== 'true') {
    return false;
  }
  if (resolveAudienceMode(settings) === 'student') {
    return false;
  }
  if (String(item?.audience_tag || '').toLowerCase() === 'student') {
    return false;
  }
  const isUrgent =
    Number(item?.priority || 0) >= 2 ||
    String(item?.priority_tag || '').toLowerCase() === 'urgent' ||
    /\burgent\b/i.test(String(item?.title || ''));
  if (isUrgent) {
    return false;
  }
  return !isTimeWithinWorkHours(fireDateOrHHMM, settings);
}
