/**
 * Pure Vector SVG Companion Factory (100% Offline, Zero Raster Images, Zero RAM Bloat)
 * Inspired by the 6 user-selected mascots + 2 bonus productivity companions:
 *   1. `study_book` — Cute Study Notebook with pencil & pastel tabs
 *   2. `peacock`    — Vibrant Royal Peacock with fanned iridescent plume
 *   3. `smiley`     — Glossy 3D-feel Sunny Smiley Sphere
 *   4. `saraswati`  — Wisdom Saraswati with golden halo, veena & lotus aura
 *   5. `krishna`    — Calm Krishna with peacock feather & golden flute
 *   6. `murugan`    — Courage Murugan with radiant vel & warm aura
 *   7. `focus_owl`  — Scholar Night Owl for deep late-night focus
 *   8. `zen_lotus`  — Blooming Zen Lotus for Yoga & breathwork
 *
 * Works identically inside React Native (`SvgXml`) AND Android Home-Screen Widgets (`SvgWidget`).
 */

const VALID_COMPANIONS = [
  'study_book',
  'peacock',
  'peacock_thinking',
  'smiley',
  'saraswati',
  'krishna',
  'murugan',
  'temple_gopuram',
  'focus_owl',
  'parrot',
  'pigeon',
  'zen_lotus',
  'lotus_stem',
  'lotus_pond',
  'sunflower_happy',
  'sunflower',
  'jasmine',
  'red_rose',
  'banyan_tree',
  'coconut_tree',
  'banana_tree',
  'palm_tree',
];

export function normalizeCompanionId(raw = 'study_book') {
  const key = String(raw || '').trim().toLowerCase();
  return VALID_COMPANIONS.includes(key) ? key : 'study_book';
}

function getEyeShift(eyeDir = 'center', state = 'idle') {
  if (state === 'focus') return { dx: 1.2, dy: -0.6 };
  if (eyeDir === 'left') return { dx: -2.0, dy: 0 };
  if (eyeDir === 'right') return { dx: 2.0, dy: -0.3 };
  if (eyeDir === 'up') return { dx: 0, dy: -2.0 };
  return { dx: 0, dy: 0 };
}

function renderAuraRing(color, state) {
  if (state === 'celebrate' || state === 'heart') {
    return `<circle cx="32" cy="32" r="28" fill="${color}" fill-opacity="0.16" />
            <circle cx="11" cy="12" r="2.2" fill="#FBBF24" />
            <path d="M54 9 L55.2 12.2 L58.5 13 L55.2 14 L54 17.2 L52.8 14 L49.5 13 L52.8 12.2 Z" fill="#FDE047" />
            <path d="M9 48 C7.8 46.5, 5.5 47, 5.5 48.8 C5.5 50.5, 9 52.5, 9 52.5 C9 52.5, 12.5 50.5, 12.5 48.8 C12.5 47, 10.2 46.5, 9 48 Z" fill="#FB7185" />`;
  }
  if (state === 'focus') {
    return `<circle cx="32" cy="32" r="28.5" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1.3" stroke-dasharray="6 4" />`;
  }
  if (state === 'sad') {
    return `<circle cx="32" cy="32" r="26" fill="#38BDF8" fill-opacity="0.1" />`;
  }
  return `<circle cx="32" cy="32" r="26" fill="${color}" fill-opacity="0.09" />`;
}

function renderEyesAndMouth({ lx, rx, ey, mx, my, mood, eyeShift, isDarkMouth = false }) {
  const stroke = isDarkMouth ? '#1E293B' : '#3E2723';
  const exL = (lx + eyeShift.dx).toFixed(1);
  const exR = (rx + eyeShift.dx).toFixed(1);
  const eY = (ey + eyeShift.dy).toFixed(1);

  if (mood === 'heart' || mood === 'celebrate') {
    return `<path d="M${lx} ${ey - 1.5} C${lx - 1.6} ${ey - 3.6}, ${lx - 4.4} ${ey - 2.6}, ${lx - 4.4} ${ey - 0.2} C${lx - 4.4} ${ey + 2.2}, ${lx} ${ey + 4.4}, ${lx} ${ey + 4.4} C${lx} ${ey + 4.4}, ${lx + 4.4} ${ey + 2.2}, ${lx + 4.4} ${ey - 0.2} C${lx + 4.4} ${ey - 2.6}, ${lx + 1.6} ${ey - 3.6}, ${lx} ${ey - 1.5} Z" fill="#E11D48" />
            <path d="M${rx} ${ey - 1.5} C${rx - 1.6} ${ey - 3.6}, ${rx - 4.4} ${ey - 2.6}, ${rx - 4.4} ${ey - 0.2} C${rx - 4.4} ${ey + 2.2}, ${rx} ${ey + 4.4}, ${rx} ${ey + 4.4} C${rx} ${ey + 4.4}, ${rx + 4.4} ${ey + 2.2}, ${rx + 4.4} ${ey - 0.2} C${rx + 4.4} ${ey - 2.6}, ${rx + 1.6} ${ey - 3.6}, ${rx} ${ey - 1.5} Z" fill="#E11D48" />
            <path d="M${mx - 5.5} ${my} Q${mx} ${my + 6.5} ${mx + 5.5} ${my}" stroke="${stroke}" stroke-width="2" stroke-linecap="round" fill="none" />`;
  }

  if (mood === 'sad') {
    return `<path d="M${lx - 3} ${ey - 4.5} L${lx + 2.8} ${ey - 2.5}" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" />
            <path d="M${rx + 3} ${ey - 4.5} L${rx - 2.8} ${ey - 2.5}" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" />
            <circle cx="${lx}" cy="${ey}" r="2.7" fill="${stroke}" />
            <circle cx="${rx}" cy="${ey}" r="2.7" fill="${stroke}" />
            <path d="M${lx - 2} ${ey + 4.2} C${lx - 3.2} ${ey + 6.8}, ${lx - 3.2} ${ey + 9.2}, ${lx - 2} ${ey + 9.2} C${lx - 0.8} ${ey + 9.2}, ${lx - 0.8} ${ey + 6.8}, ${lx - 2} ${ey + 4.2} Z" fill="#38BDF8" />
            <path d="M${mx - 4.5} ${my + 3} Q${mx} ${my - 1.5} ${mx + 4.5} ${my + 3}" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round" fill="none" />`;
  }

  return `<circle cx="${lx}" cy="${ey}" r="3.8" fill="#FFFFFF" />
          <circle cx="${rx}" cy="${ey}" r="3.8" fill="#FFFFFF" />
          <circle cx="${exL}" cy="${eY}" r="2.2" fill="${stroke}" />
          <circle cx="${exR}" cy="${eY}" r="2.2" fill="${stroke}" />
          <circle cx="${(Number(exL) - 0.8).toFixed(1)}" cy="${(Number(eY) - 0.8).toFixed(1)}" r="0.85" fill="#FFFFFF" />
          <circle cx="${(Number(exR) - 0.8).toFixed(1)}" cy="${(Number(eY) - 0.8).toFixed(1)}" r="0.85" fill="#FFFFFF" />
          <path d="M${mx - 4.5} ${my} Q${mx} ${my + 4.5} ${mx + 4.5} ${my}" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round" fill="none" />`;
}

export function buildCompanionSvg({
  companionId = 'study_book',
  mood = 'happy',
  state = 'idle', // 'idle' | 'focus' | 'celebrate' | 'heart' | 'sad' | 'break'
  accent = '#FF5A36',
  eyeDir = 'center',
  size = 56,
} = {}) {
  const id = normalizeCompanionId(companionId);
  const effMood =
    mood === 'sad' || state === 'sad'
      ? 'sad'
      : mood === 'heart' || state === 'celebrate' || state === 'heart'
        ? 'heart'
        : 'happy';
  const shift = getEyeShift(eyeDir, state);
  const aura = renderAuraRing(accent, effMood === 'sad' ? 'sad' : effMood === 'heart' ? 'celebrate' : state);

  let body = '';

  switch (id) {
    case 'study_book':
      body = `
        <!-- Bookmark & Pastel Index Tabs -->
        <rect x="46" y="19" width="6.5" height="6" rx="1.8" fill="#FB7185" />
        <rect x="46" y="27" width="6.5" height="6" rx="1.8" fill="#FACC15" />
        <rect x="46" y="35" width="6.5" height="6" rx="1.8" fill="#4ADE80" />
        <path d="M21 48 L21 56 L24 53.5 L27 56 L27 48 Z" fill="#FBBF24" />
        <!-- Book Spine & Cream Cover -->
        <rect x="14" y="12" width="34" height="39" rx="6" fill="#38BDF8" />
        <rect x="18" y="13" width="29" height="36" rx="4.5" fill="#FEF3C7" stroke="#E5D5A7" stroke-width="1" />
        <!-- Curled Top-Right Page -->
        <path d="M38 13 L47 13 L47 22 Q41 19 38 13 Z" fill="#FFFBEB" stroke="#E5D5A7" stroke-width="0.9" />
        <!-- Cute Pencil Held Left -->
        <g transform="rotate(${state === 'focus' ? -18 : -10} 11 33)">
          <rect x="6.5" y="22" width="5.5" height="17" rx="1.2" fill="#F59E0B" />
          <polygon points="6.5,22 9.25,16 12,22" fill="#FDE68A" />
          <polygon points="8.2,18.2 9.25,16 10.3,18.2" fill="#1E293B" />
          <rect x="6.5" y="37" width="5.5" height="3.2" rx="1" fill="#FB7185" />
        </g>
        <!-- Rosy Cheeks -->
        <ellipse cx="22.5" cy="34.5" rx="2.6" ry="1.6" fill="#FB7185" fill-opacity="0.45" />
        <ellipse cx="41.5" cy="34.5" rx="2.6" ry="1.6" fill="#FB7185" fill-opacity="0.45" />
        ${renderEyesAndMouth({ lx: 26, rx: 38, ey: 30, mx: 32, my: 36, mood: effMood, eyeShift: shift })}
        <!-- Little Feet -->
        <path d="M26 51 L26 55 Q24 56.5 22 55.5" stroke="#D6C4A5" stroke-width="2.4" stroke-linecap="round" fill="none" />
        <path d="M38 51 L38 55 Q40 56.5 42 55.5" stroke="#D6C4A5" stroke-width="2.4" stroke-linecap="round" fill="none" />`;
      break;

    case 'peacock':
      body = `
        <!-- Iridescent Fanned Plume -->
        <circle cx="14" cy="36" r="8" fill="#0D9488" />
        <circle cx="16" cy="24" r="8" fill="#10B981" />
        <circle cx="24" cy="17" r="7.5" fill="#6366F1" />
        <circle cx="40" cy="17" r="7.5" fill="#6366F1" />
        <circle cx="48" cy="24" r="8" fill="#10B981" />
        <circle cx="50" cy="36" r="8" fill="#0D9488" />
        <!-- Gold Feather Eyes -->
        <circle cx="13.5" cy="36" r="3" fill="#FBBF24" /><circle cx="13.5" cy="36" r="1.4" fill="#1E3A8A" />
        <circle cx="16" cy="24" r="3" fill="#FBBF24" /><circle cx="16" cy="24" r="1.4" fill="#1E3A8A" />
        <circle cx="24" cy="17" r="2.8" fill="#FBBF24" /><circle cx="24" cy="17" r="1.3" fill="#1E3A8A" />
        <circle cx="40" cy="17" r="2.8" fill="#FBBF24" /><circle cx="40" cy="17" r="1.3" fill="#1E3A8A" />
        <circle cx="48" cy="24" r="3" fill="#FBBF24" /><circle cx="48" cy="24" r="1.4" fill="#1E3A8A" />
        <circle cx="50.5" cy="36" r="3" fill="#FBBF24" /><circle cx="50.5" cy="36" r="1.4" fill="#1E3A8A" />
        <!-- Crown Crest -->
        <path d="M29 14 L26 8 M32 13 L32 6 M35 14 L38 8" stroke="#0D9488" stroke-width="1.6" stroke-linecap="round" />
        <circle cx="26" cy="7.5" r="2.1" fill="#F59E0B" />
        <circle cx="32" cy="5.8" r="2.3" fill="#FBBF24" />
        <circle cx="38" cy="7.5" r="2.1" fill="#F59E0B" />
        <!-- Royal Blue Body & Head -->
        <ellipse cx="32" cy="43" rx="9.5" ry="11" fill="#1D4ED8" />
        <ellipse cx="32" cy="44" rx="5.5" ry="7.5" fill="#06B6D4" fill-opacity="0.7" />
        <circle cx="32" cy="25.5" r="10.5" fill="#2563EB" />
        ${renderEyesAndMouth({ lx: 27.5, rx: 36.5, ey: 25, mx: 32, my: 31, mood: effMood, eyeShift: shift, isDarkMouth: true })}
        <!-- Golden Beak & Feet -->
        <polygon points="30,27.5 34,27.5 32,31.5" fill="#F59E0B" />
        <path d="M28.5 53.5 L28.5 57 M35.5 53.5 L35.5 57" stroke="#D97706" stroke-width="2" stroke-linecap="round" />`;
      break;

    case 'saraswati':
      body = `
        <!-- Radiant Golden Halo -->
        <circle cx="32" cy="24" r="16" fill="#FDE68A" fill-opacity="0.58" stroke="#F59E0B" stroke-width="1.2" />
        <!-- Lotus Seat -->
        <ellipse cx="32" cy="52" rx="19" ry="5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
        <ellipse cx="22" cy="51" rx="7" ry="3.2" fill="#FFFBEB" stroke="#FCD34D" stroke-width="0.9" />
        <ellipse cx="42" cy="51" rx="7" ry="3.2" fill="#FFFBEB" stroke="#FCD34D" stroke-width="0.9" />
        <!-- White & Gold Sari Body -->
        <path d="M21 37 Q32 34 43 37 L47 51 Q32 54 17 51 Z" fill="#FFFDF7" stroke="#D97706" stroke-width="1.2" />
        <path d="M23 39 L40 49" stroke="#F59E0B" stroke-width="1.8" stroke-linecap="round" />
        <!-- Golden Crown (Mukut) -->
        <path d="M23 18 Q32 5 41 18 Z" fill="#F59E0B" stroke="#B45309" stroke-width="0.9" />
        <circle cx="32" cy="11" r="2.2" fill="#FEF08A" />
        <!-- Hair & Warm Face -->
        <circle cx="32" cy="26.5" r="10.5" fill="#3B2314" />
        <circle cx="32" cy="27.5" r="9.2" fill="#FDE0C5" />
        <!-- Tilak -->
        <path d="M32 20.5 L32 23.2" stroke="#D97706" stroke-width="1.2" stroke-linecap="round" />
        <circle cx="32" cy="22.8" r="1.1" fill="#DC2626" />
        ${renderEyesAndMouth({ lx: 28, rx: 36, ey: 27.2, mx: 32, my: 31.8, mood: effMood, eyeShift: shift })}
        <!-- Miniature Golden Veena -->
        <g transform="rotate(-18 32 43)">
          <rect x="14" y="42" width="33" height="2.8" rx="1.4" fill="#92400E" />
          <circle cx="15.5" cy="43.5" r="4.6" fill="#D97706" stroke="#78350F" stroke-width="0.9" />
          <circle cx="44" cy="43.5" r="2.6" fill="#F59E0B" />
        </g>
        <!-- White Lotus Flower Accent -->
        <circle cx="51" cy="30" r="3.4" fill="#FFFFFF" stroke="#F472B6" stroke-width="0.9" />`;
      break;

    case 'krishna':
      body = `
        <!-- Soft Golden Aura -->
        <circle cx="32" cy="25" r="15.5" fill="#FEF08A" fill-opacity="0.48" />
        <!-- Peacock Feather on Crown -->
        <g transform="rotate(-22 25 11)">
          <ellipse cx="22" cy="10" rx="4.2" ry="6.2" fill="#10B981" />
          <circle cx="22" cy="8.5" r="2.5" fill="#FBBF24" />
          <circle cx="22" cy="8.5" r="1.3" fill="#1D4ED8" />
        </g>
        <!-- Golden Dhoti & Sash -->
        <path d="M23 38 L41 38 L44 53 Q32 56 20 53 Z" fill="#FBBF24" stroke="#D97706" stroke-width="1.1" />
        <path d="M23 39 L40 48" stroke="#EA580C" stroke-width="1.7" />
        <!-- Sky-Blue Divine Skin & Torso -->
        <rect x="25" y="34" width="14" height="6.5" rx="3" fill="#93C5FD" />
        <circle cx="32" cy="25" r="11" fill="#1E293B" />
        <circle cx="32" cy="26.5" r="9.4" fill="#93C5FD" />
        <!-- Golden Crown -->
        <path d="M23 19 Q32 8 41 19 Z" fill="#F59E0B" stroke="#B45309" stroke-width="0.9" />
        <circle cx="32" cy="13.5" r="1.9" fill="#10B981" />
        <!-- Tilak -->
        <path d="M32 20 L32 22.8" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" />
        ${renderEyesAndMouth({ lx: 28, rx: 36, ey: 26.5, mx: 32, my: 31, mood: effMood, eyeShift: shift, isDarkMouth: true })}
        <!-- Golden Flute (Bansuri) -->
        <g transform="rotate(-6 32 35)">
          <rect x="14" y="33.5" width="36" height="3.2" rx="1.6" fill="#F59E0B" stroke="#B45309" stroke-width="0.8" />
          <circle cx="26" cy="35.1" r="0.7" fill="#78350F" />
          <circle cx="30" cy="35.1" r="0.7" fill="#78350F" />
          <circle cx="34" cy="35.1" r="0.7" fill="#78350F" />
        </g>`;
      break;

    case 'murugan':
      body = `
        <!-- Radiant Temple Halo -->
        <circle cx="32" cy="24" r="15.5" fill="#FED7AA" fill-opacity="0.58" stroke="#EA580C" stroke-width="1.1" />
        <!-- Golden Vel (Spear of Wisdom) on Left -->
        <rect x="10.5" y="18" width="2.8" height="35" rx="1.4" fill="#D97706" />
        <path d="M11.9 7 Q18.5 16 11.9 22 Q5.3 16 11.9 7 Z" fill="#FBBF24" stroke="#B45309" stroke-width="1" />
        <path d="M10 15.5 L13.8 15.5" stroke="#FFFFFF" stroke-width="1.1" />
        <!-- Companion Mini Peacock Peek on Right -->
        <ellipse cx="50" cy="46" rx="5.5" ry="7" fill="#0D9488" />
        <circle cx="51" cy="37" r="3.4" fill="#1D4ED8" />
        <polygon points="53.5,36.8 56,37.8 53.5,38.8" fill="#F59E0B" />
        <!-- Saffron & Crimson Royal Dhoti -->
        <path d="M23 38 L41 38 L44 53 Q32 56 20 53 Z" fill="#FBBF24" stroke="#DC2626" stroke-width="1.2" />
        <path d="M22 38 L41 48" stroke="#EA580C" stroke-width="2.4" />
        <rect x="25" y="34" width="14" height="6" rx="3" fill="#FDBA8C" />
        <!-- Head, Crown & Peacock Crest -->
        <circle cx="32" cy="10" r="2.6" fill="#10B981" />
        <path d="M23 19 Q32 7 41 19 Z" fill="#F59E0B" stroke="#B45309" stroke-width="1" />
        <circle cx="32" cy="26.5" r="9.8" fill="#FDE0C5" />
        <!-- Sacred Vibhuti Stripes & Kumkum -->
        <path d="M27.5 20.5 L36.5 20.5 M28 22.3 L36 22.3" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" />
        <circle cx="32" cy="22.8" r="1.4" fill="#DC2626" />
        ${renderEyesAndMouth({ lx: 28, rx: 36, ey: 27.5, mx: 32, my: 32, mood: effMood, eyeShift: shift })}`;
      break;

    case 'focus_owl':
      body = `
        <!-- Scholar Night Owl -->
        <ellipse cx="32" cy="36" rx="16" ry="18" fill="#4338CA" />
        <ellipse cx="32" cy="40" rx="11" ry="12" fill="#E0E7FF" />
        <polygon points="18,22 21,12 27,20" fill="#312E81" />
        <polygon points="46,22 43,12 37,20" fill="#312E81" />
        <!-- Big Golden Scholar Glasses -->
        <circle cx="25.5" cy="27.5" r="7" fill="#FFFFFF" stroke="#FBBF24" stroke-width="1.8" />
        <circle cx="38.5" cy="27.5" r="7" fill="#FFFFFF" stroke="#FBBF24" stroke-width="1.8" />
        <line x1="32.5" y1="27.5" x2="31.5" y2="27.5" stroke="#FBBF24" stroke-width="1.8" />
        <circle cx="${(25.5 + shift.dx).toFixed(1)}" cy="${(27.5 + shift.dy).toFixed(1)}" r="${effMood === 'heart' ? 3.2 : 2.8}" fill="${effMood === 'heart' ? '#E11D48' : '#1E1B4B'}" />
        <circle cx="${(38.5 + shift.dx).toFixed(1)}" cy="${(27.5 + shift.dy).toFixed(1)}" r="${effMood === 'heart' ? 3.2 : 2.8}" fill="${effMood === 'heart' ? '#E11D48' : '#1E1B4B'}" />
        <polygon points="29.5,33.5 34.5,33.5 32,38.5" fill="#F59E0B" />
        <path d="M27 53 L27 56.5 M37 53 L37 56.5" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round" />`;
      break;

    case 'zen_lotus':
      body = `
        <!-- Blooming Multi-Petal Lotus -->
        <ellipse cx="32" cy="40" rx="18" ry="6" fill="#059669" fill-opacity="0.32" />
        <path d="M32 46 Q10 38 14 22 Q24 28 32 46 Z" fill="#F9A8D4" stroke="#EC4899" stroke-width="1" />
        <path d="M32 46 Q54 38 50 22 Q40 28 32 46 Z" fill="#F9A8D4" stroke="#EC4899" stroke-width="1" />
        <path d="M32 45 Q17 30 23 14 Q30 24 32 45 Z" fill="#FBCFE8" stroke="#EC4899" stroke-width="1" />
        <path d="M32 45 Q47 30 41 14 Q34 24 32 45 Z" fill="#FBCFE8" stroke="#EC4899" stroke-width="1" />
        <path d="M32 46 Q24 28 32 10 Q40 28 32 46 Z" fill="#FFF1F2" stroke="#EC4899" stroke-width="1.2" />
        ${renderEyesAndMouth({ lx: 28, rx: 36, ey: 31, mx: 32, my: 36.2, mood: effMood, eyeShift: shift })}`;
      break;

    case 'smiley':
    default:
      body = `
        <!-- 3D Glossy Sunny Smiley Sphere -->
        <defs>
          <radialGradient id="sg" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FEF08A" />
            <stop offset="65%" stop-color="#FACC15" />
            <stop offset="100%" stop-color="#EAB308" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="33" r="21" fill="url(#sg)" stroke="#D97706" stroke-width="1.2" />
        <ellipse cx="24" cy="21" rx="6" ry="3.2" fill="#FFFFFF" fill-opacity="0.45" transform="rotate(-24 24 21)" />
        <ellipse cx="19" cy="37" rx="3.4" ry="2" fill="#FB7185" fill-opacity="0.45" />
        <ellipse cx="45" cy="37" rx="3.4" ry="2" fill="#FB7185" fill-opacity="0.45" />
        ${renderEyesAndMouth({ lx: 24, rx: 40, ey: 29, mx: 32, my: 36.5, mood: effMood, eyeShift: shift, isDarkMouth: true })}`;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${aura}${body}</svg>`;
}
