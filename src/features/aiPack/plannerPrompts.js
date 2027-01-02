/**
 * Multimodal Timetable / Exam Scanner, Pre-Processor, Strict JSON Schema Validator
 * & Weighted T-7 Prep Planner for the optional LiteRT-LM AI Pack.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { generate as nativeGenerate } from '../../../modules/litert-lm';
import { getDb } from '../../db/database';
import { scheduleReminderNotification } from '../../services/notificationService';
import { refreshAllPinnedWidgetsFromDb } from '../../widget/widgetBridge';
import { loadInstalledAiPack, unloadAiPack } from './aiPackManager';

const MAX_IMAGE_DIM = 1024;
const DEFAULT_WEIGHT = 1;

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatYMD(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDaysYMD(ymd, deltaDays) {
  const [y, m, d] = String(ymd || '').split('-').map(Number);
  const dt = new Date(y || new Date().getFullYear(), (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return formatYMD(dt);
}

function safeHHMM(val, fallback = '09:00') {
  const s = String(val || '').trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : fallback;
}

function safeYMD(val, fallback) {
  const s = String(val || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

/**
 * Pre-processes a photo before multimodal inference:
 * EXIF-normalizes orientation and scales max(width, height) <= 1024 px.
 */
export async function preprocessScanImage(imageUri, width = 0, height = 0) {
  if (!imageUri) throw new Error('No image URI provided.');
  const ctx = ImageManipulator.manipulate(imageUri);
  const w = Number(width) || 0;
  const h = Number(height) || 0;

  if (w > MAX_IMAGE_DIM || h > MAX_IMAGE_DIM) {
    if (w >= h) {
      ctx.resize({ width: MAX_IMAGE_DIM });
    } else {
      ctx.resize({ height: MAX_IMAGE_DIM });
    }
  } else if (w === 0 && h === 0) {
    ctx.resize({ width: MAX_IMAGE_DIM });
  }

  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({
    compress: 0.85,
    format: SaveFormat.JPEG,
  });

  return {
    uri: saved?.uri || imageUri,
    width: saved?.width || Math.min(w || MAX_IMAGE_DIM, MAX_IMAGE_DIM),
    height: saved?.height || Math.min(h || MAX_IMAGE_DIM, MAX_IMAGE_DIM),
  };
}

/**
 * Lightweight offline PDF pre-processor: validates existence and extracts readable
 * ASCII/UTF-8 snippets for uncompressed streams (never allocates huge files in JS heap).
 */
export async function preprocessPdfDocument(pdfUri, fileName = 'document.pdf') {
  const info = await FileSystem.getInfoAsync(pdfUri, { size: true });
  if (!info.exists || Number(info.size || 0) <= 0) {
    throw new Error('Selected PDF could not be read.');
  }
  const size = Number(info.size || 0);
  let textHint = '';

  if (size <= 2 * 1024 * 1024) {
    try {
      const raw = await FileSystem.readAsStringAsync(pdfUri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const matches = raw.match(/\(([^()]{3,120})\)\s*Tj/g) || [];
      textHint = matches
        .slice(0, 60)
        .map((m) => m.replace(/^\(|\)\s*Tj$/g, '').trim())
        .filter(Boolean)
        .join(' | ');
    } catch {
      textHint = '';
    }
  }

  return {
    uri: pdfUri,
    fileName,
    sizeBytes: size,
    extractedText: textHint.slice(0, 3500),
  };
}

export function buildTimetableAndDeadlinePrompt(audienceMode = 'hybrid', todayStr = formatYMD(new Date()), extraText = '') {
  const roleDesc =
    audienceMode === 'student'
      ? 'student college timetable, exams, assignments, and lab submissions'
      : audienceMode === 'working_pro'
        ? 'work shift roster, recurring meetings, sprints, and client deadlines'
        : 'classes, work shifts, meetings, exams, and project deadlines';

  return [
    `You are an offline schedule parser for AMG Focus Flow. Today is ${todayStr}.`,
    `Extract ${roleDesc} from the attached input.`,
    'Respond with STRICT JSON ONLY matching this exact schema (no prose, no markdown):',
    JSON.stringify({
      is_unclear: false,
      recurring_schedule: [
        {
          title: 'string',
          day_of_week: 1,
          start_time: '09:00',
          end_time: '10:00',
          room_or_link: '',
          instructor_or_host: '',
          audience_tag: 'student | work',
          priority_tag: 'deep_work | urgent | quick',
        },
      ],
      deadlines: [
        {
          title: 'string',
          due_date: 'YYYY-MM-DD',
          due_time: '18:00',
          category: 'exam | assignment | sprint | deliverable',
          audience_tag: 'student | work',
          weight: 1,
          priority_tag: 'urgent | deep_work | quick',
          notes: '',
        },
      ],
      study_plan_blocks: [],
    }),
    'Rules: day_of_week uses 0=Sun..6=Sat. Times must be 24h HH:mm. If the photo/text is blurry or unreadable, return {"is_unclear":true,"recurring_schedule":[],"deadlines":[],"study_plan_blocks":[]}.',
    extraText ? `Extracted document text:\n${extraText}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildT7StudyPlanPrompt(deadlines = [], audienceMode = 'hybrid', todayStr = formatYMD(new Date())) {
  return [
    `You are a T-7 weighted study/sprint planner. Today is ${todayStr}. Mode: ${audienceMode}.`,
    'Given these upcoming deadlines, create focused 45-90 min study_plan_blocks across the 7 days before each due_date.',
    'Return STRICT JSON ONLY: {"is_unclear":false,"study_plan_blocks":[{"title":"string","deadline_index":0,"planned_date":"YYYY-MM-DD","start_time":"18:00","end_time":"19:00","duration_minutes":60,"block_type":"revision | sprint | mock_test","priority_tag":"deep_work | urgent"}]}',
    `Deadlines:\n${JSON.stringify(deadlines)}`,
  ].join('\n');
}

export function extractStrictJson(rawText = '') {
  let s = String(rawText || '').trim();
  if (!s) return null;
  if (s.startsWith('```')) {
    s = s.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  }
  const first = s.indexOf('{');
  const last = s.lastIndexOf('}');
  if (first < 0 || last <= first) return null;
  try {
    return JSON.parse(s.slice(first, last + 1));
  } catch {
    return null;
  }
}

export function validateAndNormalizePlanPayload(rawOrObj, audienceMode = 'hybrid', todayStr = formatYMD(new Date())) {
  const obj = typeof rawOrObj === 'string' ? extractStrictJson(rawOrObj) : rawOrObj;
  const defaultTag = audienceMode === 'working_pro' ? 'work' : 'student';

  if (!obj || typeof obj !== 'object') {
    return {
      isUnclear: true,
      recurring_schedule: [],
      deadlines: [],
      study_plan_blocks: [],
    };
  }

  const recurring = (Array.isArray(obj.recurring_schedule) ? obj.recurring_schedule : [])
    .map((r) => ({
      title: String(r?.title || '').trim(),
      day_of_week: Math.max(0, Math.min(6, Number(r?.day_of_week) || 1)),
      start_time: safeHHMM(r?.start_time, '09:00'),
      end_time: safeHHMM(r?.end_time, '10:00'),
      room_or_link: String(r?.room_or_link || '').trim(),
      instructor_or_host: String(r?.instructor_or_host || '').trim(),
      audience_tag: String(r?.audience_tag || defaultTag).toLowerCase() === 'work' ? 'work' : 'student',
      priority_tag: ['urgent', 'deep_work', 'quick'].includes(String(r?.priority_tag || '').toLowerCase())
        ? String(r.priority_tag).toLowerCase()
        : 'deep_work',
      alert_enabled: 1,
    }))
    .filter((r) => r.title.length > 0);

  const deadlines = (Array.isArray(obj.deadlines) ? obj.deadlines : [])
    .map((d) => ({
      title: String(d?.title || '').trim(),
      due_date: safeYMD(d?.due_date, addDaysYMD(todayStr, 7)),
      due_time: safeHHMM(d?.due_time, '18:00'),
      category: String(d?.category || (defaultTag === 'student' ? 'exam' : 'deliverable')).trim(),
      audience_tag: String(d?.audience_tag || defaultTag).toLowerCase() === 'work' ? 'work' : 'student',
      weight: Math.max(0.5, Math.min(10, Number(d?.weight) || DEFAULT_WEIGHT)),
      readiness_pct: Math.max(0, Math.min(100, Math.round(Number(d?.readiness_pct) || 0))),
      priority_tag: ['urgent', 'deep_work', 'quick'].includes(String(d?.priority_tag || '').toLowerCase())
        ? String(d.priority_tag).toLowerCase()
        : 'urgent',
      notes: String(d?.notes || '').trim(),
    }))
    .filter((d) => d.title.length > 0);

  const studyBlocks = (Array.isArray(obj.study_plan_blocks) ? obj.study_plan_blocks : [])
    .map((b) => ({
      title: String(b?.title || '').trim(),
      planned_date: safeYMD(b?.planned_date, todayStr),
      start_time: safeHHMM(b?.start_time, '18:00'),
      end_time: safeHHMM(b?.end_time, '19:00'),
      duration_minutes: Math.max(15, Math.min(240, Math.round(Number(b?.duration_minutes) || 60))),
      block_type: String(b?.block_type || 'revision').trim(),
      priority_tag: ['urgent', 'deep_work', 'quick'].includes(String(b?.priority_tag || '').toLowerCase())
        ? String(b.priority_tag).toLowerCase()
        : 'deep_work',
      status: 'PLANNED',
    }))
    .filter((b) => b.title.length > 0);

  const isUnclear =
    Boolean(obj.is_unclear) ||
    (recurring.length === 0 && deadlines.length === 0 && studyBlocks.length === 0);

  return {
    isUnclear,
    recurring_schedule: recurring,
    deadlines,
    study_plan_blocks: studyBlocks,
  };
}

/**
 * Generates a weighted 7-day (T-7) prep plan deterministically from deadlines.
 * Works instantly both as a post-scan step and as a zero-LLM fallback.
 */
export function generateDeterministicT7Blocks(deadlines = [], todayStr = formatYMD(new Date())) {
  const blocks = [];
  const list = Array.isArray(deadlines) ? deadlines : [];

  list.forEach((dl) => {
    if (!dl?.title || !dl?.due_date) return;
    const weight = Math.max(1, Math.min(5, Number(dl.weight) || 1));
    const isExam = /exam|quiz|test|viva/i.test(`${dl.category} ${dl.title}`);
    const totalDays = Math.min(7, Math.max(3, Math.round(weight * 2 + 2)));
    const durationMin = weight >= 3 ? 90 : weight >= 2 ? 60 : 45;
    const startTime = dl.audience_tag === 'work' ? '10:00' : '18:00';
    const [sh, sm] = startTime.split(':').map(Number);
    const endTotalMin = sh * 60 + sm + durationMin;
    const endTime = `${pad2(Math.floor(endTotalMin / 60) % 24)}:${pad2(endTotalMin % 60)}`;

    for (let offset = totalDays; offset >= 1; offset -= 1) {
      const plannedDate = addDaysYMD(dl.due_date, -offset);
      if (plannedDate < todayStr) continue;
      const stage =
        offset === 1
          ? isExam
            ? 'Final Revision & Mock'
            : 'Final Polish & Submit'
          : offset <= 3
            ? isExam
              ? 'Practice Problems'
              : 'Deep Sprint Execution'
            : 'Concept Outline';
      blocks.push({
        title: `T-${offset} ${dl.title} — ${stage}`,
        planned_date: plannedDate,
        start_time: startTime,
        end_time: endTime,
        duration_minutes: durationMin,
        block_type: isExam ? 'revision' : 'sprint',
        priority_tag: offset <= 2 ? 'urgent' : 'deep_work',
        status: 'PLANNED',
      });
    }
  });

  return blocks;
}

/**
 * Full on-device multimodal scan:
 * loadModel (GPU->CPU fallback) -> preprocess -> generate strict JSON -> validate -> ALWAYS unload().
 */
export async function runAiDocumentScan({
  imageUri = '',
  imageWidth = 0,
  imageHeight = 0,
  pdfUri = '',
  pdfName = '',
  audienceMode = 'hybrid',
  todayStr = formatYMD(new Date()),
} = {}) {
  let processedImgPath = '';
  let extraText = '';

  if (imageUri) {
    const img = await preprocessScanImage(imageUri, imageWidth, imageHeight);
    processedImgPath = img.uri;
  } else if (pdfUri) {
    const pdf = await preprocessPdfDocument(pdfUri, pdfName);
    extraText = pdf.extractedText || `PDF file: ${pdf.fileName} (${pdf.sizeBytes} bytes)`;
  }

  let backend = 'NONE';
  let elapsedMs = 0;

  try {
    const loadRes = await loadInstalledAiPack(true);
    backend = loadRes?.backend || 'CPU';

    const prompt = buildTimetableAndDeadlinePrompt(audienceMode, todayStr, extraText);
    const genRes = await nativeGenerate({
      prompt,
      imagePath: processedImgPath,
      maxTokens: 1200,
    });
    elapsedMs = Number(genRes?.elapsedMs || 0);
    const validated = validateAndNormalizePlanPayload(genRes?.text || '', audienceMode, todayStr);
    return {
      ...validated,
      backend: genRes?.backend || backend,
      elapsedMs,
      sourceLabel: imageUri ? 'Photo scan' : pdfName || 'PDF scan',
    };
  } finally {
    // Always close the Engine immediately so zero RAM stays allocated in background.
    await unloadAiPack().catch(() => {});
  }
}

/**
 * Commits user-confirmed rows into SQLite (`recurring_schedule`, `deadlines`, `study_plan_blocks`),
 * schedules deadline/T-7 alerts, and refreshes pinned home widgets.
 */
export async function commitConfirmedAiPlan(plan = {}, _settings = {}) {
  const db = await getDb();
  const now = Date.now();
  const recurring = Array.isArray(plan.recurring_schedule) ? plan.recurring_schedule : [];
  const deadlines = Array.isArray(plan.deadlines) ? plan.deadlines : [];
  const blocks = Array.isArray(plan.study_plan_blocks) ? plan.study_plan_blocks : [];

  let savedSchedule = 0;
  let savedDeadlines = 0;
  let savedBlocks = 0;

  for (const r of recurring) {
    if (!String(r?.title || '').trim()) continue;
    await db.runAsync(
      `INSERT INTO recurring_schedule
       (title, day_of_week, start_time, end_time, room_or_link, instructor_or_host, audience_tag, priority_tag, alert_enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        String(r.title).trim(),
        Math.max(0, Math.min(6, Number(r.day_of_week) || 1)),
        safeHHMM(r.start_time, '09:00'),
        safeHHMM(r.end_time, '10:00'),
        String(r.room_or_link || ''),
        String(r.instructor_or_host || ''),
        r.audience_tag === 'work' ? 'work' : 'student',
        String(r.priority_tag || 'deep_work'),
        r.alert_enabled === 0 ? 0 : 1,
        now,
      ]
    );
    savedSchedule += 1;
  }

  for (const d of deadlines) {
    if (!String(d?.title || '').trim()) continue;
    const dueDate = safeYMD(d.due_date, formatYMD(new Date()));
    const dueTime = safeHHMM(d.due_time, '18:00');
    const res = await db.runAsync(
      `INSERT INTO deadlines
       (title, due_date, due_time, category, audience_tag, weight, readiness_pct, priority_tag, is_completed, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?);`,
      [
        String(d.title).trim(),
        dueDate,
        dueTime,
        String(d.category || 'exam'),
        d.audience_tag === 'work' ? 'work' : 'student',
        Math.max(0.5, Number(d.weight) || 1),
        Math.max(0, Math.min(100, Number(d.readiness_pct) || 0)),
        String(d.priority_tag || 'urgent'),
        String(d.notes || ''),
        now,
      ]
    );
    savedDeadlines += 1;

    await scheduleReminderNotification({
      id: `dl-${res.lastInsertRowId}`,
      title: `Deadline: ${String(d.title).trim()}`,
      reminder_date: dueDate,
      reminder_time: dueTime,
      reminder_type: 'REMINDER',
      pre_alert_minutes: 60,
      repeat_daily: 0,
    }).catch(() => {});
  }

  for (const b of blocks) {
    if (!String(b?.title || '').trim()) continue;
    const plannedDate = safeYMD(b.planned_date, formatYMD(new Date()));
    const startTime = safeHHMM(b.start_time, '18:00');
    const res = await db.runAsync(
      `INSERT INTO study_plan_blocks
       (title, deadline_id, schedule_id, planned_date, start_time, end_time, duration_minutes, block_type, priority_tag, status, created_at)
       VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, 'PLANNED', ?);`,
      [
        String(b.title).trim(),
        plannedDate,
        startTime,
        safeHHMM(b.end_time, '19:00'),
        Math.max(15, Number(b.duration_minutes) || 60),
        String(b.block_type || 'revision'),
        String(b.priority_tag || 'deep_work'),
        now,
      ]
    );
    savedBlocks += 1;

    await scheduleReminderNotification({
      id: `t7-${res.lastInsertRowId}`,
      title: String(b.title).trim(),
      reminder_date: plannedDate,
      reminder_time: startTime,
      reminder_type: 'REMINDER',
      pre_alert_minutes: 15,
      repeat_daily: 0,
    }).catch(() => {});
  }

  await refreshAllPinnedWidgetsFromDb().catch(() => {});
  return { savedSchedule, savedDeadlines, savedBlocks };
}
