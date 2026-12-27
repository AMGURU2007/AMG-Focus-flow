/**
 * Universal Auto-Matched Regional Calendar Engine (Offline-accurate 2026–2027)
 * English (Gregorian) Calendar is ALWAYS mandatory.
 * Automatically resolves ONE matching regional calendar from Country + State:
 *   - India + Tamil Nadu                -> 'tamil'
 *   - India + Karnataka                 -> 'kannada'
 *   - India + Telangana/Andhra Pradesh  -> 'telugu'
 *   - India + Maharashtra               -> 'marathi'
 *   - India + Kerala                    -> 'malayalam'
 *   - Japan                             -> 'japanese'
 *   - USA / UK / UAE / Singapore / etc. -> 'national'
 */
import { getHolidaysForDate } from '../data/holidays.js';

export const REGIONAL_CALENDARS = [
  { key: 'auto', label: 'Auto-Matched (Location)' },
  { key: 'tamil', label: 'Tamil (தமிழ்)' },
  { key: 'kannada', label: 'Kannada Panchangam (ಕನ್ನಡ)' },
  { key: 'telugu', label: 'Telugu Panchangam (తెలుగు)' },
  { key: 'marathi', label: 'Marathi (मराठी)' },
  { key: 'malayalam', label: 'Malayalam (മലയാളം)' },
  { key: 'japanese', label: 'Japanese Rokuyo (和暦)' },
  { key: 'national', label: 'National Holidays' },
  { key: 'none', label: 'English Only' },
];

// Backward compatibility export
export const SECONDARY_CALENDARS = REGIONAL_CALENDARS;

export function resolveRegionalCalendarKey(country = 'India', state = 'Tamil Nadu', override = 'auto') {
  const cleanOverride = String(override || 'auto').trim().toLowerCase();
  if (cleanOverride && cleanOverride !== 'auto') {
    const valid = REGIONAL_CALENDARS.some((c) => c.key === cleanOverride);
    if (valid) return cleanOverride;
  }

  const c = String(country || '').trim().toLowerCase();
  const s = String(state || '').trim().toLowerCase();

  if (c === 'india') {
    if (s.includes('tamil')) return 'tamil';
    if (s.includes('karnataka')) return 'kannada';
    if (s.includes('telangana') || s.includes('andhra')) return 'telugu';
    if (s.includes('maharashtra')) return 'marathi';
    if (s.includes('kerala')) return 'malayalam';
    return 'national';
  }
  if (c === 'japan') return 'japanese';
  return 'national';
}

export function getRegionalCalendarLabel(key) {
  const found = REGIONAL_CALENDARS.find((c) => c.key === key);
  return found ? found.label : 'National Holidays';
}

// Solar Tamil month start anchors (Gregorian YYYY-MM-DD -> Tamil month name)
const TAMIL_MONTH_STARTS = [
  { start: '2025-12-16', name: 'மார்கழி', en: 'Margazhi' },
  { start: '2026-01-14', name: 'தை', en: 'Thai' },
  { start: '2026-02-13', name: 'மாசி', en: 'Maasi' },
  { start: '2026-03-14', name: 'பங்குனி', en: 'Panguni' },
  { start: '2026-04-14', name: 'சித்திரை', en: 'Chithirai' },
  { start: '2026-05-15', name: 'வைகாசி', en: 'Vaikasi' },
  { start: '2026-06-15', name: 'ஆனி', en: 'Aani' },
  { start: '2026-07-17', name: 'ஆடி', en: 'Aadi' },
  { start: '2026-08-17', name: 'ஆவணி', en: 'Avani' },
  { start: '2026-09-17', name: 'புரட்டாசி', en: 'Purattasi' },
  { start: '2026-10-18', name: 'ஐப்பசி', en: 'Aippasi' },
  { start: '2026-11-17', name: 'கார்த்திகை', en: 'Karthigai' },
  { start: '2026-12-16', name: 'மார்கழி', en: 'Margazhi' },
  { start: '2027-01-14', name: 'தை', en: 'Thai' },
  { start: '2027-02-13', name: 'மாசி', en: 'Maasi' },
  { start: '2027-03-15', name: 'பங்குனி', en: 'Panguni' },
  { start: '2027-04-14', name: 'சித்திரை', en: 'Chithirai' },
  { start: '2027-05-15', name: 'வைகாசி', en: 'Vaikasi' },
  { start: '2027-06-15', name: 'ஆனி', en: 'Aani' },
  { start: '2027-07-17', name: 'ஆடி', en: 'Aadi' },
  { start: '2027-08-17', name: 'ஆவணி', en: 'Avani' },
  { start: '2027-09-17', name: 'புரட்டாசி', en: 'Purattasi' },
  { start: '2027-10-18', name: 'ஐப்பசி', en: 'Aippasi' },
  { start: '2027-11-17', name: 'கார்த்திகை', en: 'Karthigai' },
  { start: '2027-12-16', name: 'மார்கழி', en: 'Margazhi' },
];

// Lunisolar Masa start anchors for Kannada, Telugu & Marathi (2025-12 to 2027-12)
const LUNISOLAR_MASA_STARTS = [
  { start: '2025-12-20', en: 'Pushya', kn: 'ಪುಷ್ಯ', te: 'పుష్య', mr: 'पौष' },
  { start: '2026-01-19', en: 'Magha', kn: 'ಮಾಘ', te: 'మాఘ', mr: 'माघ' },
  { start: '2026-02-18', en: 'Phalguna', kn: 'ಫಾಲ್ಗುಣ', te: 'ఫాల్గుణ', mr: 'फाल्गुन' },
  { start: '2026-03-19', en: 'Chaitra', kn: 'ಚೈತ್ರ', te: 'చైత్ర', mr: 'चैत्र' },
  { start: '2026-04-18', en: 'Vaishakha', kn: 'ವೈಶಾಖ', te: 'వైశాఖ', mr: 'वैशाख' },
  { start: '2026-05-17', en: 'Jyeshtha', kn: 'ಜ್ಯೇಷ್ಠ', te: 'జ్యేష్ఠ', mr: 'ज्येष्ठ' },
  { start: '2026-06-16', en: 'Ashadha', kn: 'ಆಷಾಢ', te: 'ఆషాఢ', mr: 'आषाढ' },
  { start: '2026-07-15', en: 'Shravana', kn: 'ಶ್ರಾವಣ', te: 'శ్రావణ', mr: 'श्रावण' },
  { start: '2026-08-13', en: 'Bhadrapada', kn: 'ಭಾದ್ರಪದ', te: 'భాద్రపద', mr: 'भाद्रपद' },
  { start: '2026-09-11', en: 'Ashwina', kn: 'ಆಶ್ವೀಜ', te: 'ఆశ్వయుజ', mr: 'आश्विन' },
  { start: '2026-10-11', en: 'Kartika', kn: 'ಕಾರ್ತಿಕ', te: 'కార్తీక', mr: 'कार्तिक' },
  { start: '2026-11-10', en: 'Margashirsha', kn: 'ಮಾರ್ಗಶಿರ', te: 'మార్గశిర', mr: 'मार्गशीर्ष' },
  { start: '2026-12-09', en: 'Pushya', kn: 'ಪುಷ್ಯ', te: 'పుష్య', mr: 'पौष' },
  { start: '2027-01-08', en: 'Magha', kn: 'ಮಾಘ', te: 'మాఘ', mr: 'माघ' },
  { start: '2027-02-07', en: 'Phalguna', kn: 'ಫಾಲ್ಗುಣ', te: 'ఫాల్గుణ', mr: 'फाल्गुन' },
  { start: '2027-03-09', en: 'Chaitra', kn: 'ಚೈತ್ರ', te: 'చైత్ర', mr: 'चैत्र' },
  { start: '2027-04-07', en: 'Vaishakha', kn: 'ವೈಶಾಖ', te: 'వైశాఖ', mr: 'वैशाख' },
];

// Solar Malayalam month start anchors (Kollam Era)
const MALAYALAM_MONTH_STARTS = [
  { start: '2025-12-16', ml: 'ധനു', en: 'Dhanu' },
  { start: '2026-01-14', ml: 'മകരം', en: 'Makaram' },
  { start: '2026-02-13', ml: 'കുംഭം', en: 'Kumbham' },
  { start: '2026-03-14', ml: 'മീനം', en: 'Meenam' },
  { start: '2026-04-14', ml: 'മേടം', en: 'Medam' },
  { start: '2026-05-15', ml: 'ഇടവം', en: 'Edavam' },
  { start: '2026-06-15', ml: 'മിഥുനം', en: 'Mithunam' },
  { start: '2026-07-17', ml: 'കർക്കടകം', en: 'Karkidakam' },
  { start: '2026-08-17', ml: 'ചിങ്ങം', en: 'Chingam' },
  { start: '2026-09-17', ml: 'കന്നി', en: 'Kanni' },
  { start: '2026-10-18', ml: 'തുലാം', en: 'Thulam' },
  { start: '2026-11-17', ml: 'വൃശ്ചികം', en: 'Vrishchikam' },
  { start: '2026-12-16', ml: 'ധനു', en: 'Dhanu' },
  { start: '2027-01-14', ml: 'മകരം', en: 'Makaram' },
  { start: '2027-02-13', ml: 'കുംഭം', en: 'Kumbham' },
  { start: '2027-03-15', ml: 'മീനം', en: 'Meenam' },
  { start: '2027-04-14', ml: 'മേടം', en: 'Medam' },
];

// Curated 2026–2027 Tamil & Hindu auspicious / religious observances
const TAMIL_EVENTS = {
  '2026-01-03': ['Pournami'],
  '2026-01-14': ['Bhogi', 'Ekadashi'],
  '2026-01-15': ['Thai Pongal'],
  '2026-01-16': ['Mattu Pongal', 'Thiruvalluvar Day', 'Pradosham'],
  '2026-01-17': ['Kaanum Pongal', 'Uzhavar Thirunal'],
  '2026-01-18': ['Thai Amavasai'],
  '2026-01-24': ['Sashti'],
  '2026-01-28': ['Karthigai'],
  '2026-02-01': ['Thaipusam', 'Pournami'],
  '2026-02-15': ['Maha Shivaratri', 'Pradosham'],
  '2026-02-17': ['Amavasai'],
  '2026-03-03': ['Pournami', 'Masi Magam'],
  '2026-03-19': ['Amavasai'],
  '2026-04-01': ['Panguni Uthiram', 'Pournami'],
  '2026-04-14': ['Puthandu (Tamil New Year)'],
  '2026-04-17': ['Amavasai'],
  '2026-05-01': ['Chitra Pournami'],
  '2026-05-16': ['Amavasai'],
  '2026-05-31': ['Pournami'],
  '2026-06-15': ['Amavasai'],
  '2026-06-29': ['Pournami'],
  '2026-07-14': ['Amavasai'],
  '2026-07-29': ['Pournami'],
  '2026-08-03': ['Aadi Perukku'],
  '2026-08-12': ['Aadi Amavasai'],
  '2026-08-28': ['Pournami'],
  '2026-09-10': ['Amavasai'],
  '2026-09-14': ['Vinayagar Chaturthi'],
  '2026-09-26': ['Pournami'],
  '2026-10-10': ['Mahalaya Amavasai'],
  '2026-10-19': ['Ayudha Pooja'],
  '2026-10-20': ['Vijayadashami'],
  '2026-10-25': ['Pournami'],
  '2026-11-08': ['Deepavali'],
  '2026-11-09': ['Amavasai'],
  '2026-11-15': ['Skanda Sashti'],
  '2026-11-24': ['Karthigai Deepam', 'Pournami'],
  '2026-12-08': ['Amavasai'],
  '2026-12-20': ['Vaikunta Ekadashi', 'Sashti'],
  '2026-12-21': ['Pradosham'],
  '2026-12-23': ['Pournami', 'Arudra Darisanam'],
  '2026-12-24': ['Margazhi Pournami'],
  '2027-01-07': ['Amavasai'],
  '2027-01-15': ['Thai Pongal'],
  '2027-01-22': ['Pournami'],
  '2027-04-14': ['Puthandu (Tamil New Year)'],
};

const ROKUYO_CYCLE = ['大安', '赤口', '先勝', '友引', '先負', '仏滅'];

function parseUTC(dateStr) {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

function findAnchor(list, dateStr) {
  let chosen = list[0];
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].start <= dateStr) {
      chosen = list[i];
    } else {
      break;
    }
  }
  const day = Math.max(1, Math.floor((parseUTC(dateStr) - parseUTC(chosen.start)) / 86400000) + 1);
  return { chosen, day };
}

export function getTamilDateInfo(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
  const { chosen, day } = findAnchor(TAMIL_MONTH_STARTS, dateStr);
  return {
    calendar: 'tamil',
    monthTa: chosen.name,
    monthEn: chosen.en,
    day,
    shortLabel: `${chosen.name.slice(0, 2)} ${day}`,
    fullLabel: `${chosen.name} ${day} (${chosen.en} ${day})`,
    events: TAMIL_EVENTS[dateStr] || [],
  };
}

export function getKannadaTeluguDateInfo(dateStr, kind = 'kannada') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
  const { chosen, day } = findAnchor(LUNISOLAR_MASA_STARTS, dateStr);
  const paksha = day <= 15 ? 'Shukla' : 'Krishna';
  const tithiDay = day <= 15 ? day : day - 15;
  const localMonth = kind === 'telugu' ? chosen.te : chosen.kn;
  const extraEvents = [];
  if (dateStr === '2026-03-19') extraEvents.push('Ugadi');
  if (dateStr === '2026-01-14') extraEvents.push('Makara Sankranti');
  if (kind === 'kannada' && dateStr === '2026-11-01') extraEvents.push('Kannada Rajyotsava');
  return {
    calendar: kind,
    monthLocal: localMonth,
    monthEn: chosen.en,
    day: tithiDay,
    shortLabel: `${chosen.en.slice(0, 3)} ${tithiDay}`,
    fullLabel: `${localMonth} (${chosen.en}) · ${paksha} ${tithiDay}`,
    events: extraEvents,
  };
}

export function getMarathiDateInfo(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
  const { chosen, day } = findAnchor(LUNISOLAR_MASA_STARTS, dateStr);
  const paksha = day <= 15 ? 'Shukla' : 'Krishna';
  const tithiDay = day <= 15 ? day : day - 15;
  const extraEvents = [];
  if (dateStr === '2026-03-19') extraEvents.push('Gudi Padwa');
  if (dateStr === '2026-05-01') extraEvents.push('Maharashtra Day');
  if (dateStr === '2026-09-14') extraEvents.push('Ganesh Chaturthi');
  return {
    calendar: 'marathi',
    monthLocal: chosen.mr,
    monthEn: chosen.en,
    day: tithiDay,
    shortLabel: `${chosen.mr.slice(0, 3)} ${tithiDay}`,
    fullLabel: `${chosen.mr} (${chosen.en}) · ${paksha} ${tithiDay}`,
    events: extraEvents,
  };
}

export function getMalayalamDateInfo(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
  const { chosen, day } = findAnchor(MALAYALAM_MONTH_STARTS, dateStr);
  const extraEvents = [];
  if (dateStr === '2026-04-14') extraEvents.push('Vishu');
  if (dateStr === '2026-08-26') extraEvents.push('Thiruvonam (Onam)');
  return {
    calendar: 'malayalam',
    monthLocal: chosen.ml,
    monthEn: chosen.en,
    day,
    shortLabel: `${chosen.en.slice(0, 3)} ${day}`,
    fullLabel: `${chosen.ml} ${day} (${chosen.en} ${day})`,
    events: extraEvents,
  };
}

export function getJapaneseDateInfo(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const reiwaYear = y - 2018;
  const rokuyo = ROKUYO_CYCLE[(y + m + d) % ROKUYO_CYCLE.length];

  return {
    calendar: 'japanese',
    shortLabel: `${m}/${d} ${rokuyo}`,
    fullLabel: `令和${reiwaYear}年${m}月${d}日 · ${rokuyo}`,
    events: rokuyo === '大安' ? ['Taian (Auspicious)'] : [],
  };
}

export function getNationalDateInfo(dateStr, country = 'India', state = '') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
  const holidays = getHolidaysForDate(dateStr, country, state);
  return {
    calendar: 'national',
    shortLabel: holidays.length > 0 ? '★' : '',
    fullLabel: `${country}${state ? ` · ${state}` : ''} Holidays`,
    events: holidays.map((h) => h.name),
  };
}

export function getSecondaryCalendarInfo(dateStr, calendarKey = 'none', country = 'India', state = '') {
  if (calendarKey === 'tamil') return getTamilDateInfo(dateStr);
  if (calendarKey === 'kannada') return getKannadaTeluguDateInfo(dateStr, 'kannada');
  if (calendarKey === 'telugu') return getKannadaTeluguDateInfo(dateStr, 'telugu');
  if (calendarKey === 'marathi') return getMarathiDateInfo(dateStr);
  if (calendarKey === 'malayalam') return getMalayalamDateInfo(dateStr);
  if (calendarKey === 'japanese') return getJapaneseDateInfo(dateStr);
  if (calendarKey === 'national') return getNationalDateInfo(dateStr, country, state);
  return null;
}

export function getSecondaryCalendarMonthMap(year, monthIndex, calendarKey = 'none', country = 'India', state = '') {
  if (!calendarKey || calendarKey === 'none') return {};
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const map = {};
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const info = getSecondaryCalendarInfo(dateStr, calendarKey, country, state);
    if (info) map[dateStr] = info;
  }
  return map;
}
