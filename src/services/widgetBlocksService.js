/**
 * Modular Home-Screen Widget Blocks & Premium Surface Texture Engine (100% Offline SQLite)
 * - 5 Premium Surface Textures:
 *   1. `frosted`      — Frosted One UI Glass (translucent glass + crisp 1px hairline border)
 *   2. `matte_slate`  — Matte Slate (deep matte charcoal + inner depth)
 *   3. `paper_grain`  — Soft Paper Grain (warm alabaster tactile paper + crisp ink)
 *   4. `pastel`       — Pastel Mist (accent-tinted soft mist + 1px hairline border)
 *   5. `custom_photo` — Custom Gallery Photo + Dark/Light Overlay Opacity (20%–85%)
 * - 7-Day Focus & Task Growth Sparkline + Offline Consistency Trend (zero external APIs)
 * - 30-Day Habit Consistency Heatmap computation from local SQLite tasks & logs
 * - Reactive Smiley Companion SVG (`happy` 😊, `heart` ❤️, `sad` 😢)
 */
import { buildCompanionSvg } from './companionSvgFactory';
import { getSetting, setSetting } from '../db/database';
import { formatDateYYYYMMDD } from './taskWindowEngine';

export const SMILEY_STATE_SETTING_KEY = 'widget_smiley_state_json';

export const WIDGET_ACCENT_PRESETS = [
  { id: 'theme', label: 'Theme', hex: '' },
  { id: 'coral', label: 'Coral', hex: '#FF5A36' },
  { id: 'blue', label: 'One UI Blue', hex: '#3B82F6' },
  { id: 'emerald', label: 'Emerald', hex: '#10B981' },
  { id: 'violet', label: 'Violet', hex: '#8B5CF6' },
  { id: 'amber', label: 'Amber', hex: '#F59E0B' },
  { id: 'rose', label: 'Rose', hex: '#EC4899' },
];

export const WIDGET_OPACITY_PRESETS = [
  { id: 'glass', label: '72%', value: 0.72 },
  { id: 'frosted', label: '86%', value: 0.86 },
  { id: 'soft', label: '94%', value: 0.94 },
  { id: 'solid', label: '100%', value: 1.0 },
];

export const WIDGET_RADIUS_PRESETS = [
  { id: 'crisp', label: '18dp', value: 18 },
  { id: 'oneui', label: '26dp', value: 26 },
  { id: 'ios', label: '32dp', value: 32 },
];

function clampOpacityToHexAlpha(opacity = 0.88, minVal = 0.15, maxVal = 1) {
  const num = Number(opacity);
  const clamped = Number.isFinite(num) ? Math.max(minVal, Math.min(maxVal, num)) : 0.88;
  return Math.round(clamped * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

export function applyHexOpacity(hex6 = '#FFFFFF', opacity = 0.88, minVal = 0.15) {
  const clean = String(hex6 || '#FFFFFF').trim();
  const base = /^#[0-9A-Fa-f]{6}/.test(clean) ? clean.slice(0, 7) : '#FFFFFF';
  return `${base}${clampOpacityToHexAlpha(opacity, minVal, 1)}`;
}

/**
 * Resolves the Premium One UI / iOS Widget Surface Designs + Custom Photo Overlay (`20%`–`85%`)
 * using 8-digit `#RRGGBBAA` colors compatible with `react-native-android-widget`.
 * Designs: `minimal_ivory` (Default Notebook), `peacock_royal`, `saraswati_gold`, `vrindavan_flute`,
 * `vel_saffron`, `frosted_obsidian`, `glass_aura`, `exam_focus`, `pastel_calm`, `aurora_violet`,
 * `sakura_silk`, `custom_photo` (plus legacy aliases `frosted`, `matte_slate`, `paper_grain`, `pastel`).
 */
export function resolveModularWidgetPalette({
  surfaceStyle = 'minimal_ivory',
  isDark = false,
  opacity = 0.92,
  accentColor = '#FF5A36',
  photoOverlayMode = 'dark',
  photoOverlayOpacity = 0.52,
} = {}) {
  const styleKey = String(surfaceStyle || 'minimal_ivory').toLowerCase();
  const effOpacity = Number.isFinite(Number(opacity)) ? Number(opacity) : 0.92;
  const cleanAcc = /^#[0-9A-Fa-f]{6}/.test(String(accentColor || '')) ? accentColor.slice(0, 7) : '#FF5A36';

  if (styleKey === 'custom_photo') {
    const ov = Math.max(0.2, Math.min(0.85, Number(photoOverlayOpacity) || 0.52));
    if (photoOverlayMode === 'light') {
      return {
        bg: applyHexOpacity('#F8FAFC', ov, 0.2),
        border: '#FFFFFF99',
        innerHighlight: '#FFFFFF55',
        cardBg: '#FFFFFFBF',
        recessedBg: '#FFFFFFA6',
        textMain: '#0F172A',
        textMuted: '#334155',
        ringTrack: '#0F172A24',
      };
    }
    return {
      bg: applyHexOpacity('#0B1120', ov, 0.2),
      border: '#FFFFFF38',
      innerHighlight: '#FFFFFF1F',
      cardBg: '#0F172A99',
      recessedBg: '#090D16B3',
      textMain: '#F8FAFC',
      textMuted: '#E2E8F0',
      ringTrack: '#FFFFFF38',
    };
  }

  if (styleKey === 'peacock_royal') {
    return {
      bg: applyHexOpacity('#0C2836', Math.max(0.86, effOpacity)),
      border: '#2DD4BF80',
      innerHighlight: '#5EEAD433',
      cardBg: applyHexOpacity('#113B4D', Math.min(1, effOpacity + 0.04)),
      recessedBg: '#071B26CC',
      textMain: '#F0FDFA',
      textMuted: '#99F6E4',
      ringTrack: '#2DD4BF33',
    };
  }

  if (styleKey === 'saraswati_gold') {
    return {
      bg: applyHexOpacity('#FFFDF7', Math.max(0.92, effOpacity)),
      border: '#D9770688',
      innerHighlight: '#FDE68A80',
      cardBg: '#FFFFFF',
      recessedBg: '#FEF6DF',
      textMain: '#422006',
      textMuted: '#92400E',
      ringTrack: '#FDE68A',
    };
  }

  if (styleKey === 'vrindavan_flute') {
    return {
      bg: applyHexOpacity('#132E4D', Math.max(0.88, effOpacity)),
      border: '#60A5FA77',
      innerHighlight: '#93C5FD33',
      cardBg: applyHexOpacity('#1B416B', Math.min(1, effOpacity + 0.04)),
      recessedBg: '#0C2038CC',
      textMain: '#EFF6FF',
      textMuted: '#BFDBFE',
      ringTrack: '#60A5FA33',
    };
  }

  if (styleKey === 'vel_saffron') {
    return {
      bg: applyHexOpacity('#1E1A1C', Math.max(0.9, effOpacity)),
      border: '#FB923C88',
      innerHighlight: '#FDBA7433',
      cardBg: applyHexOpacity('#2C2425', Math.min(1, effOpacity + 0.04)),
      recessedBg: '#120F11D9',
      textMain: '#FFF7ED',
      textMuted: '#FED7AA',
      ringTrack: '#FB923C33',
    };
  }

  if (styleKey === 'aurora_violet') {
    return {
      bg: applyHexOpacity('#17142B', Math.max(0.88, effOpacity)),
      border: '#A78BFA77',
      innerHighlight: '#C4B5FD2B',
      cardBg: applyHexOpacity('#241F42', Math.min(1, effOpacity + 0.04)),
      recessedBg: '#0F0D1ECC',
      textMain: '#F5F3FF',
      textMuted: '#DDD6FE',
      ringTrack: '#A78BFA33',
    };
  }

  if (styleKey === 'sakura_silk') {
    return {
      bg: applyHexOpacity('#FFF5F8', Math.max(0.92, effOpacity)),
      border: '#F472B666',
      innerHighlight: '#FFFFFFDD',
      cardBg: '#FFFFFF',
      recessedBg: '#FCE7F3',
      textMain: '#500724',
      textMuted: '#9D174D',
      ringTrack: '#FBCFE8',
    };
  }

  if (styleKey === 'frosted_obsidian') {
    return {
      bg: applyHexOpacity('#0D1017', Math.min(0.95, Math.max(0.76, effOpacity))),
      border: '#FFFFFF36',
      innerHighlight: '#FFFFFF1E',
      cardBg: applyHexOpacity('#161B26', Math.min(1, effOpacity + 0.04)),
      recessedBg: '#080A0F',
      textMain: '#FFFFFF',
      textMuted: '#A5B4C8',
      ringTrack: '#FFFFFF24',
    };
  }

  if (styleKey === 'minimal_ivory') {
    return {
      bg: applyHexOpacity('#FAF8F5', Math.max(0.88, effOpacity)),
      border: '#E5DFD5',
      innerHighlight: '#FFFFFFEE',
      cardBg: '#FFFFFF',
      recessedBg: '#F1ECE4',
      textMain: '#18181B',
      textMuted: '#635D55',
      ringTrack: '#E2DBD0',
    };
  }

  if (styleKey === 'glass_aura') {
    const auraBase = isDark ? '#1A1730' : '#F4F1FF';
    const auraCard = isDark ? '#2B244D' : '#FFFFFF';
    const auraRec = isDark ? '#120F24' : '#E8E2FF';
    return {
      bg: applyHexOpacity(auraBase, Math.min(0.9, effOpacity)),
      border: `${cleanAcc}66`,
      innerHighlight: isDark ? '#FFFFFF22' : '#FFFFFFDD',
      cardBg: applyHexOpacity(auraCard, isDark ? 0.72 : 0.88),
      recessedBg: applyHexOpacity(auraRec, isDark ? 0.78 : 0.92),
      textMain: isDark ? '#F8FAFC' : '#1E1B4B',
      textMuted: isDark ? '#C4B5FD' : '#4C1D95',
      ringTrack: `${cleanAcc}33`,
    };
  }

  if (styleKey === 'exam_focus') {
    return {
      bg: applyHexOpacity('#0A1921', Math.max(0.88, effOpacity)),
      border: '#10B98166',
      innerHighlight: '#10B98128',
      cardBg: applyHexOpacity('#102630', Math.min(1, effOpacity + 0.05)),
      recessedBg: '#071218',
      textMain: '#ECFDF5',
      textMuted: '#6EE7B7',
      ringTrack: '#10B98133',
    };
  }

  if (styleKey === 'matte_slate' || styleKey === 'dark') {
    return {
      bg: applyHexOpacity('#181C26', effOpacity),
      border: '#30384B',
      innerHighlight: '#FFFFFF12',
      cardBg: applyHexOpacity('#222836', Math.min(1, effOpacity + 0.06)),
      recessedBg: '#12151E',
      textMain: '#F8FAFC',
      textMuted: '#94A3B8',
      ringTrack: '#2F374A',
    };
  }

  if (styleKey === 'paper_grain' || styleKey === 'light') {
    return {
      bg: applyHexOpacity('#F6F3EB', effOpacity),
      border: '#DDD5C5',
      innerHighlight: '#FFFFFFCC',
      cardBg: '#FCFBF7',
      recessedBg: '#EBE5D8',
      textMain: '#1C201E',
      textMuted: '#5C6460',
      ringTrack: '#DCD4C4',
    };
  }

  if (styleKey === 'pastel' || styleKey === 'pastel_calm') {
    const pastelMap = {
      '#FF5A36': { base: '#FFF1EC', card: '#FFFFFF', rec: '#FFE4DC', border: '#FFC9B8', text: '#431407', muted: '#9A3412' },
      '#3B82F6': { base: '#EFF6FF', card: '#FFFFFF', rec: '#DBEAFE', border: '#BFDBFE', text: '#0F172A', muted: '#1E40AF' },
      '#10B981': { base: '#ECFDF5', card: '#FFFFFF', rec: '#D1FAE5', border: '#A7F3D0', text: '#064E3B', muted: '#047857' },
      '#8B5CF6': { base: '#F5F3FF', card: '#FFFFFF', rec: '#EDE9FE', border: '#DDD6FE', text: '#2E1065', muted: '#5B21B6' },
      '#F59E0B': { base: '#FFFBEB', card: '#FFFFFF', rec: '#FEF3C7', border: '#FDE68A', text: '#451A03', muted: '#92400E' },
      '#EC4899': { base: '#FDF2F8', card: '#FFFFFF', rec: '#FCE7F3', border: '#FBCFE8', text: '#500724', muted: '#9D174D' },
    };
    const p = pastelMap[cleanAcc.toUpperCase()] || pastelMap['#FF5A36'];
    return {
      bg: applyHexOpacity(p.base, effOpacity),
      border: p.border,
      innerHighlight: '#FFFFFFAA',
      cardBg: applyHexOpacity(p.card, Math.min(1, effOpacity + 0.08)),
      recessedBg: p.rec,
      textMain: p.text,
      textMuted: p.muted,
      ringTrack: p.border,
    };
  }

  // Default: 'frosted' (Frosted One UI Glass)
  if (isDark) {
    return {
      bg: applyHexOpacity('#1C202B', Math.min(0.95, effOpacity)),
      border: '#FFFFFF2E',
      innerHighlight: '#FFFFFF14',
      cardBg: '#FFFFFF14',
      recessedBg: '#00000042',
      textMain: '#F8FAFC',
      textMuted: '#CBD5E1',
      ringTrack: '#FFFFFF33',
    };
  }
  return {
    bg: applyHexOpacity('#FFFFFF', Math.min(0.96, effOpacity)),
    border: '#0F172A1E',
    innerHighlight: '#FFFFFFCC',
    cardBg: '#FFFFFFD9',
    recessedBg: '#0F172A10',
    textMain: '#0F172A',
    textMuted: '#475569',
    ringTrack: '#0F172A1F',
  };
}

/**
 * Computes 7-day Daily Focus & Task Growth metrics 100% offline from local SQLite logs & tasks.
 */
export function computeSevenDayGrowthSeries(workLogs = [], tasks = [], now = new Date()) {
  const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const values = [];
  const labels = [];
  let todayMinutes = 0;
  let todayCompleted = 0;

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const dStr = formatDateYYYYMMDD(d);
    labels.push(dayLetters[d.getDay()]);

    let mins = 0;
    workLogs.forEach((lg) => {
      if (!lg?.start_ts) return;
      const ld = formatDateYYYYMMDD(new Date(Number(lg.start_ts)));
      if (ld === dStr) {
        mins += Math.max(0, Number(lg.duration_minutes) || 0);
      }
    });

    let completedCount = 0;
    tasks.forEach((t) => {
      if (t?.scheduled_date === dStr && Number(t.is_completed) === 1) {
        completedCount += 1;
      }
    });

    const growthScore = mins + completedCount * 20;
    values.push(Math.max(4, growthScore));

    if (offset === 0) {
      todayMinutes = Math.round(mins);
      todayCompleted = completedCount;
    }
  }

  const prevAvg = values.slice(0, 6).reduce((a, b) => a + b, 0) / 6 || 1;
  const todayScore = values[6] || 4;
  const pct = Math.round(((todayScore - prevAvg) / prevAvg) * 100);
  const deltaLabel = pct >= 0 ? `+${Math.min(199, pct)}%` : `${Math.max(-95, pct)}%`;
  const hrs = (todayMinutes / 60).toFixed(1);

  return {
    mode: 'focus',
    title: '7D FOCUS GROWTH',
    primaryValue: todayMinutes >= 60 ? `${hrs}h` : `${todayMinutes}m · ${todayCompleted}✓`,
    deltaLabel,
    isPositive: pct >= 0,
    values,
    labels,
  };
}

/**
 * Computes 30-Day GitHub-style Habit Consistency Heatmap cells 100% offline from SQLite.
 * Each day cell has:
 *  - `state`: 'completed_high' | 'completed_med' | 'completed_low' | 'missed' | 'empty'
 *  - `completedCount`, `missedCount`, `focusMinutes`
 */
export function computeThirtyDayHabitHeatmap(tasks = [], workLogs = [], now = new Date()) {
  const byDate = {};

  (tasks || []).forEach((t) => {
    const dStr = t?.scheduled_date;
    if (!dStr) return;
    if (!byDate[dStr]) byDate[dStr] = { completed: 0, missed: 0, focusMin: 0 };
    if (Number(t.is_completed) === 1 || t.status === 'COMPLETED' || t.attendance_status === 'COMPLETED') {
      byDate[dStr].completed += 1;
    } else if (t.status === 'ABSENT' || t.attendance_status === 'ABSENT') {
      byDate[dStr].missed += 1;
    }
  });

  (workLogs || []).forEach((lg) => {
    if (!lg?.start_ts) return;
    const dStr = formatDateYYYYMMDD(new Date(Number(lg.start_ts)));
    if (!byDate[dStr]) byDate[dStr] = { completed: 0, missed: 0, focusMin: 0 };
    byDate[dStr].focusMin += Math.max(0, Number(lg.duration_minutes) || 0);
  });

  const cells = [];
  let activeDays = 0;
  let missedDays = 0;

  for (let offset = 29; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const dateStr = formatDateYYYYMMDD(d);
    const stat = byDate[dateStr] || { completed: 0, missed: 0, focusMin: 0 };
    const score = stat.completed * 25 + stat.focusMin;

    let state = 'empty';
    if (score >= 90 || stat.completed >= 3) {
      state = 'completed_high';
      activeDays += 1;
    } else if (score >= 40 || stat.completed === 2) {
      state = 'completed_med';
      activeDays += 1;
    } else if (score > 0 || stat.completed === 1) {
      state = 'completed_low';
      activeDays += 1;
    } else if (stat.missed > 0) {
      state = 'missed';
      missedDays += 1;
    }

    cells.push({
      dateStr,
      dayNum: d.getDate(),
      isToday: offset === 0,
      state,
      completed: stat.completed,
      missed: stat.missed,
      focusMin: Math.round(stat.focusMin),
    });
  }

  return {
    cells,
    activeDays,
    missedDays,
    consistencyPct: Math.round((activeDays / 30) * 100),
  };
}

export async function getSmileyWidgetState() {
  try {
    const [rawState, rawMood] = await Promise.all([
      getSetting(SMILEY_STATE_SETTING_KEY, ''),
      getSetting('smiley_mood', 'happy'),
    ]);
    const mood = ['happy', 'heart', 'sad'].includes(rawMood) ? rawMood : 'happy';
    if (rawState) {
      const parsed = JSON.parse(rawState);
      return {
        mood,
        eyeDir: parsed.eyeDir || 'right',
        heartUntilTs: Number(parsed.heartUntilTs) || 0,
      };
    }
    return { mood, eyeDir: 'right', heartUntilTs: 0 };
  } catch {
    return { mood: 'happy', eyeDir: 'right', heartUntilTs: 0 };
  }
}

export async function setSmileyMood(nextMood = 'happy') {
  const safeMood = ['happy', 'heart', 'sad'].includes(nextMood) ? nextMood : 'happy';
  await setSetting('smiley_mood', safeMood);
  return safeMood;
}

export async function cycleSmileyWidgetInteraction(burstHearts = true, explicitMood = null) {
  const dirs = ['right', 'up', 'left', 'center'];
  const current = await getSmileyWidgetState();
  const idx = dirs.indexOf(current.eyeDir);
  const nextDir = dirs[(idx + 1) % dirs.length];
  const nextMood = explicitMood || (burstHearts ? 'heart' : 'happy');
  const nextState = {
    eyeDir: nextDir,
    heartUntilTs: nextMood === 'heart' ? Date.now() + 180000 : 0,
  };
  await Promise.all([
    setSetting(SMILEY_STATE_SETTING_KEY, JSON.stringify(nextState)),
    setSetting('smiley_mood', nextMood),
  ]);
  return { ...nextState, mood: nextMood };
}

export function buildSmileyCompanionSvg({
  companionId = 'study_book',
  mood = 'happy',
  state = 'idle',
  accent = '#FF5A36',
  eyeDir = 'right',
  showHearts = false,
  size = 52,
} = {}) {
  const resolvedMood = mood === 'sad' ? 'sad' : mood === 'heart' || showHearts ? 'heart' : 'happy';
  return buildCompanionSvg({
    companionId,
    mood: resolvedMood,
    state: resolvedMood === 'heart' ? 'celebrate' : resolvedMood === 'sad' ? 'sad' : state,
    accent,
    eyeDir,
    size,
  });
}

export function buildLiveGraphSvg({
  values = [12, 24, 18, 32, 28, 40, 46],
  accent = '#FF5A36',
  trackColor = '#CBD5E144',
  width = 128,
  height = 38,
} = {}) {
  const safeVals = Array.isArray(values) && values.length >= 2 ? values.map((v) => Number(v) || 0) : [10, 20, 16, 28, 34];
  const max = Math.max(1, ...safeVals);
  const n = safeVals.length;
  const gap = 4;
  const barW = Math.max(6, Math.floor((width - gap * (n - 1)) / n));
  const bars = safeVals
    .map((val, idx) => {
      const x = idx * (barW + gap);
      const h = Math.max(5, Math.round((val / max) * (height - 6)));
      const y = height - h;
      const fill = idx === n - 1 ? accent : `${accent.slice(0, 7)}88`;
      return `<rect x="${x}" y="4" width="${barW}" height="${height - 4}" rx="3" fill="${trackColor}" />
              <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="${fill}" />`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${bars}</svg>`;
}
