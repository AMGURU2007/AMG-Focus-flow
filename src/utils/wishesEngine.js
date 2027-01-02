/**
 * AMG Focus Flow — 100% Offline Daily Wishes & Occasion Greetings Engine
 * Checks device date, fixed/lunar holidays, custom Birthday/Anniversary (MM-DD),
 * weekday momentum, and time-of-day greetings with zero network dependency.
 */
import { getHolidaysForDate } from '../data/holidays.js';

const FIXED_OCCASIONS = {
  '01-01': {
    id: 'new_year',
    emoji: '🎉',
    title: "New Year's Day",
    wish: '🎉 Happy New Year! Make this your most focused year.',
  },
  '01-14': {
    id: 'pongal_sankranti',
    emoji: '🌾',
    title: 'Makar Sankranti / Bhogi',
    wish: '🌾 Warm harvest wishes! Fresh energy, fresh focus.',
  },
  '01-15': {
    id: 'pongal',
    emoji: '☀️',
    title: 'Thai Pongal',
    wish: '☀️ Happy Pongal! Wishing you abundance, calm & joy.',
  },
  '01-26': {
    id: 'republic_day',
    emoji: '🇮🇳',
    title: 'Republic Day',
    wish: '🇮🇳 Happy Republic Day! Lead with purpose and pride.',
  },
  '04-14': {
    id: 'tamil_new_year',
    emoji: '🌸',
    title: 'Tamil New Year / Vishu',
    wish: '🌸 Happy New Year! May bright breakthroughs find you.',
  },
  '05-01': {
    id: 'labour_day',
    emoji: '💪',
    title: 'Labour Day',
    wish: '💪 Happy May Day! Celebrate honest work & rest well.',
  },
  '08-15': {
    id: 'independence_day',
    emoji: '🇮🇳',
    title: 'Independence Day',
    wish: '🇮🇳 Happy Independence Day! Freedom to build & grow.',
  },
  '09-05': {
    id: 'teachers_day',
    emoji: '📚',
    title: "Teachers' Day",
    wish: "📚 Happy Teachers' Day! Stay curious & keep learning.",
  },
  '10-02': {
    id: 'gandhi_jayanti',
    emoji: '🕊️',
    title: 'Gandhi Jayanti',
    wish: '🕊️ Gandhi Jayanti — Calm mind, steady purposeful action.',
  },
  '12-25': {
    id: 'christmas',
    emoji: '🎄',
    title: 'Christmas Day',
    wish: '🎄 Merry Christmas! Warmth, peace & joyful moments.',
  },
};

const WEEKDAY_WISHES = [
  '🌿 Peaceful Sunday! Recharge & set your top 3 for the week.', // Sun
  '✨ Happy Monday! Fresh week, fresh focus.',                     // Mon
  '⚡ Terrific Tuesday! Keep your momentum rolling.',              // Tue
  '🔥 Midweek Momentum! You are halfway to your weekly goal.',     // Wed
  '🚀 Thoughtful Thursday! Finish your most important block.',     // Thu
  '🎯 Focused Friday! Wrap up strong and celebrate progress.',     // Fri
  '🌤️ Super Saturday! Learn, build, or rest with intention.',      // Sat
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function normalizeMMDD(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Accept YYYY-MM-DD or MM-DD or DD/MM
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return `${pad2(match[2])}-${pad2(match[3])}`;
  match = s.match(/^(\d{1,2})-(\d{1,2})$/);
  if (match) return `${pad2(match[1])}-${pad2(match[2])}`;
  match = s.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (match) return `${pad2(match[2])}-${pad2(match[1])}`;
  return '';
}

export function getTimeOfDayWish(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return '🌙 Late-night focus — rest soon!';
  if (h < 12) return '☀️ Good Morning!';
  if (h < 17) return '🌤️ Good Afternoon!';
  if (h < 21) return '🌆 Good Evening!';
  return '🌙 Calm Evening — wind down well!';
}

/**
 * Returns the primary offline wish/greeting object for today.
 * Priority: Custom Birthday/Anniversary > Fixed Occasion > Country Holiday > Weekday Wish.
 */
export function getDailyWish(date = new Date(), options = {}) {
  const {
    country = 'India',
    state = 'Tamil Nadu',
    birthdayMMDD = '',
    anniversaryMMDD = '',
    userName = '',
  } = options || {};

  const yyyy = date.getFullYear();
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const dateStr = `${yyyy}-${mm}-${dd}`;
  const mmdd = `${mm}-${dd}`;
  const firstName = String(userName || '').trim().split(/\s+/)[0] || '';
  const nameTag = firstName ? `, ${firstName}` : '';

  // 1. Custom Birthday
  if (birthdayMMDD && normalizeMMDD(birthdayMMDD) === mmdd) {
    return {
      isOccasion: true,
      occasionType: 'birthday',
      title: 'Happy Birthday!',
      text: `🎂 Happy Birthday${nameTag}! Wishing you a brilliant year ahead.`,
      shortText: `🎂 Happy Birthday${nameTag}!`,
      timeGreeting: getTimeOfDayWish(date),
    };
  }

  // 2. Custom Anniversary
  if (anniversaryMMDD && normalizeMMDD(anniversaryMMDD) === mmdd) {
    return {
      isOccasion: true,
      occasionType: 'anniversary',
      title: 'Happy Anniversary!',
      text: `💐 Happy Anniversary${nameTag}! Celebrate the milestones you built.`,
      shortText: `💐 Happy Anniversary${nameTag}!`,
      timeGreeting: getTimeOfDayWish(date),
    };
  }

  // 3. Fixed Special Occasions (e.g., Jan 1, Pongal, Teachers' Day, Christmas)
  if (FIXED_OCCASIONS[mmdd]) {
    const occ = FIXED_OCCASIONS[mmdd];
    return {
      isOccasion: true,
      occasionType: 'occasion',
      title: occ.title,
      text: occ.wish,
      shortText: occ.wish,
      timeGreeting: getTimeOfDayWish(date),
    };
  }

  // 4. Country/State Holiday Dataset (covers lunar dates like Diwali, Eid, Holi)
  const holidays = getHolidaysForDate(dateStr, country, state);
  if (holidays.length > 0) {
    const h = holidays[0];
    const isDiwali = /diwali|deepavali/i.test(h.name);
    const isEid = /eid/i.test(h.name);
    const isHoli = /holi/i.test(h.name);
    const emoji = isDiwali ? '🪔' : isEid ? '🌙' : isHoli ? '🎨' : '🎊';
    const text = isDiwali
      ? `🪔 Happy Diwali! May bright light & calm focus guide your year.`
      : `${emoji} Happy ${h.name}! Enjoy the day with warmth and gratitude.`;
    return {
      isOccasion: true,
      occasionType: 'holiday',
      title: h.name,
      text,
      shortText: text,
      timeGreeting: getTimeOfDayWish(date),
    };
  }

  // 5. Regular Weekday + Time-of-Day Wish
  const wdWish = WEEKDAY_WISHES[date.getDay()] || WEEKDAY_WISHES[1];
  const timeGreeting = getTimeOfDayWish(date);
  return {
    isOccasion: false,
    occasionType: 'weekday',
    title: timeGreeting,
    text: wdWish,
    shortText: wdWish,
    timeGreeting,
  };
}
