export function isValidHexColor(hex) {
  if (!hex || typeof hex !== 'string') return false;
  return /^#[0-9A-Fa-f]{6}$/.test(hex.trim());
}

export function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') {
    return `rgba(255, 90, 54, ${alpha})`;
  }
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length !== 6) {
    return `rgba(255, 90, 54, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(255, 90, 54, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function adjustHex(hex, amount = 0) {
  const safe = isValidHexColor(hex) ? hex.trim() : '#FF5A36';
  const clean = safe.slice(1);
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (num & 255) + amount));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}

export const COLOR_THEMES = [
  // Signature Collection
  {
    key: 'coral',
    collection: 'Signature',
    name: 'Coral Pulse',
    subtitle: 'Warm coral & soft peach',
    light: '#FF5A36',
    dark: '#FF8A70',
    lightStops: ['#FF9B82', '#FF5A36', '#E64422'],
    darkStops: ['#FFB4A2', '#FF8A70', '#F46245'],
  },
  {
    key: 'sky',
    collection: 'Signature',
    name: 'Sky Mist Blue',
    subtitle: 'Airy sky & soft ice blue',
    light: '#38BDF8',
    dark: '#7DD3FC',
    lightStops: ['#7DD3FC', '#38BDF8', '#0284C7'],
    darkStops: ['#BAE6FD', '#7DD3FC', '#38BDF8'],
  },
  {
    key: 'sage',
    collection: 'Signature',
    name: 'Sage Mint',
    subtitle: 'Fresh sage & pastel mint',
    light: '#34D399',
    dark: '#6EE7B7',
    lightStops: ['#6EE7B7', '#34D399', '#059669'],
    darkStops: ['#A7F3D0', '#6EE7B7', '#34D399'],
  },
  {
    key: 'lavender',
    collection: 'Signature',
    name: 'Lavender Silk',
    subtitle: 'Soft violet & airy lilac',
    light: '#A78BFA',
    dark: '#C4B5FD',
    lightStops: ['#C4B5FD', '#A78BFA', '#7C3AED'],
    darkStops: ['#DDD6FE', '#C4B5FD', '#A78BFA'],
  },
  {
    key: 'rose',
    collection: 'Signature',
    name: 'Champagne Rose',
    subtitle: 'Warm rose & soft blush',
    light: '#FB7185',
    dark: '#FDA4AF',
    lightStops: ['#FDA4AF', '#FB7185', '#E11D48'],
    darkStops: ['#FECDD3', '#FDA4AF', '#FB7185'],
  },
  {
    key: 'gold',
    collection: 'Signature',
    name: 'Warm Sand Gold',
    subtitle: 'Amber glow & soft champagne',
    light: '#FBBF24',
    dark: '#FDE68A',
    lightStops: ['#FDE68A', '#FBBF24', '#D97706'],
    darkStops: ['#FEF3C7', '#FDE68A', '#FBBF24'],
  },
  // Heritage & Divine Collection (pairs with Saraswati, Krishna, Murugan & Peacock!)
  {
    key: 'peacock',
    collection: 'Heritage',
    name: 'Peacock Royal',
    subtitle: 'Teal plume, sapphire & gold',
    light: '#0D9488',
    dark: '#2DD4BF',
    lightStops: ['#2DD4BF', '#0D9488', '#1E3A8A'],
    darkStops: ['#5EEAD4', '#2DD4BF', '#38BDF8'],
  },
  {
    key: 'saraswati',
    collection: 'Heritage',
    name: 'Ivory Lotus Gold',
    subtitle: 'Sacred wisdom gold & pearl',
    light: '#D97706',
    dark: '#FCD34D',
    lightStops: ['#FDE68A', '#D97706', '#B45309'],
    darkStops: ['#FEF3C7', '#FCD34D', '#F59E0B'],
  },
  {
    key: 'vrindavan',
    collection: 'Heritage',
    name: 'Vrindavan Flute',
    subtitle: 'Calm krishna blue & butter gold',
    light: '#2563EB',
    dark: '#60A5FA',
    lightStops: ['#60A5FA', '#2563EB', '#1D4ED8'],
    darkStops: ['#93C5FD', '#60A5FA', '#3B82F6'],
  },
  {
    key: 'vel',
    collection: 'Heritage',
    name: 'Vel Saffron',
    subtitle: 'Courageous saffron & temple gold',
    light: '#EA580C',
    dark: '#FB923C',
    lightStops: ['#FDBA74', '#EA580C', '#C2410C'],
    darkStops: ['#FED7AA', '#FB923C', '#EA580C'],
  },
  // Nature & Deep Focus Collection
  {
    key: 'aurora',
    collection: 'Nature & Focus',
    name: 'Midnight Aurora',
    subtitle: 'Deep indigo & cosmic violet',
    light: '#6366F1',
    dark: '#818CF8',
    lightStops: ['#A5B4FC', '#6366F1', '#4338CA'],
    darkStops: ['#C7D2FE', '#818CF8', '#6366F1'],
  },
  {
    key: 'sakura',
    collection: 'Nature & Focus',
    name: 'Sakura Blossom',
    subtitle: 'Spring petal pink & warmth',
    light: '#EC4899',
    dark: '#F472B6',
    lightStops: ['#F9A8D4', '#EC4899', '#BE185D'],
    darkStops: ['#FBCFE8', '#F472B6', '#EC4899'],
  },
  {
    key: 'matcha',
    collection: 'Nature & Focus',
    name: 'Matcha Forest',
    subtitle: 'Grounded leaf green & zen',
    light: '#16A34A',
    dark: '#4ADE80',
    lightStops: ['#86EFAC', '#16A34A', '#15803D'],
    darkStops: ['#BBF7D0', '#4ADE80', '#22C55E'],
  },
  {
    key: 'nordic',
    collection: 'Nature & Focus',
    name: 'Nordic Frost',
    subtitle: 'Crisp glacier cyan & steel',
    light: '#0284C7',
    dark: '#38BDF8',
    lightStops: ['#7DD3FC', '#0284C7', '#0369A1'],
    darkStops: ['#BAE6FD', '#38BDF8', '#0EA5E9'],
  },
];

export const THEME_COLLECTIONS = ['Signature', 'Heritage', 'Nature & Focus'];

export const COMPANION_OPTIONS = [
  // Mascots & Heritage
  { key: 'study_book', name: 'Study Buddy', tag: 'Study', category: 'Mascots', defaultTheme: 'sky', subtitle: 'Cute 3D notebook with pencil' },
  { key: 'peacock', name: 'Royal Peacock', tag: 'Focus', category: 'Birds', defaultTheme: 'peacock', subtitle: 'Shimmering fanned plume reacts to streaks' },
  { key: 'peacock_thinking', name: 'Think Peacock', tag: 'Smart', category: 'Birds', defaultTheme: 'aurora', subtitle: 'Wise thinking peacock for positive nudges' },
  { key: 'focus_owl', name: 'Night Owl', tag: 'Focus', category: 'Birds', defaultTheme: 'gold', subtitle: '3D sharp-eyed scholar for deep study' },
  { key: 'parrot', name: 'Green Parrot', tag: 'Fresh', category: 'Birds', defaultTheme: 'matcha', subtitle: 'Vibrant emerald cheerleader for streaks' },
  { key: 'pigeon', name: 'Peace Pigeon', tag: 'Calm', category: 'Birds', defaultTheme: 'nordic', subtitle: 'Gentle iridescent calm companion' },
  { key: 'smiley', name: 'Sunny Smiley', tag: 'Classic', category: 'Mascots', defaultTheme: 'gold', subtitle: 'Expressive 3D yellow smile sphere' },
  { key: 'saraswati', name: 'Saraswati', tag: 'Heritage', category: 'Heritage', defaultTheme: 'saraswati', subtitle: 'Wisdom, veena & sacred lotus aura' },
  { key: 'krishna', name: 'Calm Krishna', tag: 'Heritage', category: 'Heritage', defaultTheme: 'vrindavan', subtitle: 'Peacock feather sway & flute serenity' },
  { key: 'murugan', name: 'Murugan', tag: 'Heritage', category: 'Heritage', defaultTheme: 'vel', subtitle: 'Courageous golden vel & protective aura' },
  { key: 'temple_gopuram', name: 'Gopuram', tag: 'Heritage', category: 'Heritage', defaultTheme: 'vel', subtitle: 'Dravidian temple tower heritage emblem' },
  // Flowers
  { key: 'zen_lotus', name: 'Zen Lotus', tag: 'Calm', category: 'Flowers', defaultTheme: 'sakura', subtitle: 'Pure 3D blooming lotus for Yoga & calm' },
  { key: 'lotus_stem', name: 'Lotus Stem', tag: 'Grace', category: 'Flowers', defaultTheme: 'rose', subtitle: 'Pink lotus rising cleanly with leaves' },
  { key: 'lotus_pond', name: 'Lotus Pond', tag: 'Serene', category: 'Flowers', defaultTheme: 'peacock', subtitle: 'Still teal pond & floating lily pads' },
  { key: 'sunflower_happy', name: 'Sunny Bloom', tag: 'Joy', category: 'Flowers', defaultTheme: 'gold', subtitle: 'Cheerful smiling sunflower for high energy' },
  { key: 'sunflower', name: 'Sunflower', tag: 'Warm', category: 'Flowers', defaultTheme: 'gold', subtitle: 'Natural sunlit golden sunflower' },
  { key: 'jasmine', name: 'Jasmine', tag: 'Pure', category: 'Flowers', defaultTheme: 'sage', subtitle: 'Fresh fragrant white malli blossoms' },
  { key: 'red_rose', name: 'Red Rose', tag: 'Bold', category: 'Flowers', defaultTheme: 'rose', subtitle: 'Deep crimson blooming rose bush' },
  // Trees
  { key: 'banyan_tree', name: 'Banyan Tree', tag: 'Roots', category: 'Trees', defaultTheme: 'matcha', subtitle: 'Grounded deep roots for lasting habits' },
  { key: 'coconut_tree', name: 'Coconut Palm', tag: 'Breeze', category: 'Trees', defaultTheme: 'sage', subtitle: 'Relaxed coastal shade & clarity' },
  { key: 'banana_tree', name: 'Banana Tree', tag: 'Growth', category: 'Trees', defaultTheme: 'matcha', subtitle: 'Abundant growth & fresh prosperity' },
  { key: 'palm_tree', name: 'Palmyra Palm', tag: 'Strong', category: 'Trees', defaultTheme: 'peacock', subtitle: 'Tall resilient Tamil Nadu palm tree' },
];

export const COMPANION_CATEGORIES = ['All', 'Mascots', 'Birds', 'Flowers', 'Trees', 'Heritage'];

const THEME_KEY_ALIASES = {
  blue: 'sky',
  emerald: 'sage',
  violet: 'lavender',
};

export function normalizeColorThemeKey(key) {
  if (!key) return 'coral';
  if (key === 'custom') return 'custom';
  const mapped = THEME_KEY_ALIASES[key] || key;
  return COLOR_THEMES.some((t) => t.key === mapped) ? mapped : 'coral';
}

export const COLOR_THEME_MAP = COLOR_THEMES.reduce((acc, item) => {
  acc[item.key] = item;
  return acc;
}, {});

export const CARD_STYLES = [
  { key: 'neumorphic', label: 'Soft Neumorphic' },
  { key: 'glass', label: 'Glass Border Glow' },
  { key: 'flat', label: 'Minimal Flat' },
];

export const BORDER_GLOW_LEVELS = [
  { key: 'off', label: 'Off' },
  { key: 'subtle', label: 'Subtle' },
  { key: 'vibrant', label: 'Vibrant' },
];

export const DENSITY_MODES = [
  { key: 'compact', label: 'Compact' },
  { key: 'spacious', label: 'Spacious' },
];

export const BASE_SURFACE_MODES = [
  { key: 'system', label: 'Auto (System)', icon: 'contrast-outline' },
  { key: 'light', label: 'Pearl White', icon: 'sunny-outline' },
  { key: 'dark', label: 'Obsidian Dark', icon: 'moon-outline' },
  { key: 'amoled', label: 'AMOLED Black', icon: 'planet-outline' },
];

export const AUDIENCE_MODES = [
  {
    key: 'student',
    label: 'Student',
    icon: 'school-outline',
    subtitle: 'Classes & Exams, study blocks & exam readiness',
  },
  {
    key: 'working_pro',
    label: 'Working Pro',
    icon: 'briefcase-outline',
    subtitle: 'Meetings & Deadlines, sprints & work-hours boundary',
  },
  {
    key: 'hybrid',
    label: 'Hybrid',
    icon: 'layers-outline',
    subtitle: 'Unified balance of classes, meetings & deadlines',
  },
];

export const PRIORITY_MATRIX_TAGS = [
  { key: 'urgent', label: 'Urgent', color: '#EF4444', icon: 'alert-circle-outline' },
  { key: 'deep_work', label: 'Deep Work', color: '#6366F1', icon: 'flash-outline' },
  { key: 'quick_5m', label: 'Quick 5-Min', color: '#10B981', icon: 'timer-outline' },
];

export function normalizeAudienceMode(raw = 'hybrid') {
  const k = String(raw || '').toLowerCase();
  if (k === 'student') return 'student';
  if (k === 'working_pro' || k === 'internship' || k === 'pro') return 'working_pro';
  return 'hybrid';
}

export function getAudienceLabels(raw = 'hybrid') {
  const mode = normalizeAudienceMode(raw);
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
      quickVoiceHint: 'Task, Action Item or Voice Note',
    };
  }
  return {
    mode,
    scheduleTitle: 'Classes, Meetings & Deadlines',
    focusTitle: 'Focus & Study Blocks',
    milestoneTitle: 'Exams & Milestones',
    quickVoiceHint: 'Task, Action Item or Voice Note',
  };
}

export const COCKPIT_MODES = [
  {
    key: 'internship',
    name: 'Deep Work & Focus',
    short: 'Deep Work',
    icon: 'flash-outline',
    subtitle: 'Hero focus timer, Top-3 MITs, Now→Next timeline, Water bar & Heatmap',
  },
  {
    key: 'student',
    name: 'Student & Exam Prep',
    short: 'Exam Mode',
    icon: 'school-outline',
    subtitle: 'Exam Countdown & 1-3-7 Readiness front-and-center + MITs & Pomodoro',
  },
  {
    key: 'zen',
    name: 'Zen Minimal Focus',
    short: 'Zen Minimal',
    icon: 'leaf-outline',
    subtitle: 'Zero clutter: Active Timer, Brain Dump, Next Single Task & Water reset',
  },
];

export function buildTheme(baseMode = 'light', colorThemeKey = 'coral', options = {}) {
  const isAmoled = baseMode === 'amoled';
  const isDark = baseMode === 'dark' || isAmoled;
  const normalizedKey = normalizeColorThemeKey(colorThemeKey);
  const cardStyle = ['neumorphic', 'glass', 'flat'].includes(options.cardStyle)
    ? options.cardStyle
    : 'neumorphic';
  const borderGlow = ['off', 'subtle', 'vibrant'].includes(options.borderGlow)
    ? options.borderGlow
    : 'subtle';
  const density = options.density === 'compact' ? 'compact' : 'spacious';
  const cardRadius = Math.max(12, Math.min(28, Number(options.cornerRadius) || 22));

  const useCustom = normalizedKey === 'custom' && isValidHexColor(options.customAccentHex);
  const colorDef = COLOR_THEME_MAP[normalizedKey] || COLOR_THEMES[0];
  const accent = useCustom
    ? options.customAccentHex.trim().toUpperCase()
    : isDark
      ? colorDef.dark
      : colorDef.light;
  const liquidStops = useCustom
    ? [adjustHex(accent, 42), accent, adjustHex(accent, -26)]
    : isDark
      ? colorDef.darkStops
      : colorDef.lightStops;

  const borderColor =
    borderGlow === 'off'
      ? isDark
        ? 'rgba(255, 255, 255, 0.06)'
        : 'rgba(15, 23, 42, 0.05)'
      : borderGlow === 'vibrant'
        ? hexToRgba(accent, isDark ? 0.58 : 0.45)
        : hexToRgba(accent, isAmoled ? 0.28 : isDark ? 0.22 : 0.16);

  const recessedBorderColor =
    borderGlow === 'off'
      ? isDark
        ? 'rgba(255, 255, 255, 0.05)'
        : 'rgba(15, 23, 42, 0.04)'
      : borderGlow === 'vibrant'
        ? hexToRgba(accent, isDark ? 0.4 : 0.32)
        : hexToRgba(accent, isAmoled ? 0.2 : isDark ? 0.15 : 0.11);

  return {
    mode: isAmoled ? 'amoled' : isDark ? 'dark' : 'light',
    isAmoled,
    colorThemeKey: useCustom ? 'custom' : colorDef.key,
    colorThemeName: useCustom ? `Custom (${accent})` : colorDef.name,
    cardStyle,
    cardRadius,
    borderGlow,
    density,
    cardPadding: density === 'compact' ? 12 : 16,
    bg: isAmoled ? '#000000' : isDark ? '#14161B' : '#EEF0F4',
    surface: isAmoled ? '#090B10' : isDark ? '#1E2128' : '#EEF0F4',
    surfaceElevated: isAmoled ? '#11151E' : isDark ? '#252932' : '#F4F6FA',
    highlight: isAmoled ? '#1C2230' : isDark ? '#2E333F' : '#FFFFFF',
    shadow: isAmoled ? '#000000' : isDark ? '#0D0F13' : '#D1D9E6',
    shadowDeep: isAmoled ? '#000000' : isDark ? '#000000' : '#BEC8D8',
    border: isAmoled ? '#1E2433' : isDark ? '#2E333E' : '#E2E8F0',
    text: isAmoled ? '#FFFFFF' : isDark ? '#F1F3F6' : '#1E222B',
    textMuted: isAmoled ? '#9CA3AF' : isDark ? '#94A3B8' : '#64748B',
    textSoft: isDark ? '#64748B' : '#94A3B8',
    accent,
    accentLight: liquidStops[0],
    accentDeep: liquidStops[2],
    accentSoft: hexToRgba(accent, isDark ? 0.2 : 0.14),
    accentGlow: hexToRgba(accent, isDark ? 0.42 : 0.32),
    accentBorder: borderColor,
    accentBorderRecessed: recessedBorderColor,
    liquidStops,
    trackBg: isAmoled ? '#05070A' : isDark ? '#101216' : '#E2E6EE',
    modalBackdrop: isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(30, 34, 43, 0.44)',
    success: isDark ? '#4ADE80' : '#22C55E',
    warning: isDark ? '#FACC15' : '#F59E0B',
    danger: isDark ? '#F87171' : '#EF4444',
    white: '#FFFFFF',
    isDark,
  };
}

export const LIGHT_THEME = buildTheme('light', 'coral');
export const DARK_THEME = buildTheme('dark', 'coral');

export const TRACK_COLOR_PALETTE = [
  '#FF5A36',
  '#38BDF8',
  '#34D399',
  '#A78BFA',
  '#FB7185',
  '#FBBF24',
  '#2DD4BF',
  '#4A90E2',
];

export const TRACK_ICON_OPTIONS = [
  'hardware-chip-outline',
  'book-outline',
  'code-slash-outline',
  'rocket-outline',
  'leaf-outline',
  'phone-portrait-outline',
  'bulb-outline',
  'fitness-outline',
];

export const SPACING = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
};

export const RADIUS = {
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
};

/**
 * Returns crisp foreground text color ('#1E2128' or '#FFFFFF') for any hex background.
 */
export function getContrastTextColor(hex = '#FF5A36') {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 165 ? '#1E2128' : '#FFFFFF';
}
