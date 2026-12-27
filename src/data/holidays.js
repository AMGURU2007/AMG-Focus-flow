/**
 * AMG Focus Flow — Offline Country & State Holiday Dataset + Dial Codes (2025–2027)
 */

export const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Japan',
  'UAE',
  'Singapore',
  'Other',
];

export const COUNTRY_DIAL_CODES = {
  India: '+91',
  'United States': '+1',
  'United Kingdom': '+44',
  Japan: '+81',
  UAE: '+971',
  Singapore: '+65',
  Other: '+1',
};

export const DIAL_CODE_OPTIONS = [
  { country: 'India', code: '+91' },
  { country: 'United States', code: '+1' },
  { country: 'United Kingdom', code: '+44' },
  { country: 'Japan', code: '+81' },
  { country: 'UAE', code: '+971' },
  { country: 'Singapore', code: '+65' },
  { country: 'Australia', code: '+61' },
  { country: 'Germany', code: '+49' },
  { country: 'Canada', code: '+1' },
];

export const STATES_BY_COUNTRY = {
  India: [
    'Tamil Nadu',
    'Karnataka',
    'Andhra Pradesh',
    'Telangana',
    'Maharashtra',
    'Kerala',
    'Delhi',
    'West Bengal',
    'Gujarat',
    'Other State',
  ],
  'United States': ['California', 'New York', 'Texas', 'Other State'],
  'United Kingdom': ['England', 'Scotland', 'Wales', 'Northern Ireland'],
  Japan: ['Tokyo', 'Osaka', 'Kyoto', 'Other Prefecture'],
  UAE: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Other Emirate'],
  Singapore: ['Singapore'],
  Other: ['General'],
};

const HOLIDAYS = [
  // ---------- INDIA NATIONAL (2025–2027) ----------
  { date: '2025-01-26', name: 'Republic Day', country: 'India', state: null, type: 'national' },
  { date: '2025-03-14', name: 'Holi', country: 'India', state: null, type: 'festival' },
  { date: '2025-03-31', name: 'Eid al-Fitr', country: 'India', state: null, type: 'festival' },
  { date: '2025-04-18', name: 'Good Friday', country: 'India', state: null, type: 'national' },
  { date: '2025-08-15', name: 'Independence Day', country: 'India', state: null, type: 'national' },
  { date: '2025-10-02', name: 'Gandhi Jayanti', country: 'India', state: null, type: 'national' },
  { date: '2025-10-20', name: 'Diwali / Deepavali', country: 'India', state: null, type: 'festival' },
  { date: '2025-12-25', name: 'Christmas Day', country: 'India', state: null, type: 'national' },

  { date: '2026-01-01', name: "New Year's Day", country: 'India', state: null, type: 'observance' },
  { date: '2026-01-26', name: 'Republic Day', country: 'India', state: null, type: 'national' },
  { date: '2026-03-04', name: 'Holi', country: 'India', state: null, type: 'festival' },
  { date: '2026-03-21', name: 'Eid al-Fitr', country: 'India', state: null, type: 'festival' },
  { date: '2026-04-03', name: 'Good Friday', country: 'India', state: null, type: 'national' },
  { date: '2026-05-01', name: 'May Day / Labour Day', country: 'India', state: null, type: 'observance' },
  { date: '2026-05-27', name: 'Eid al-Adha (Bakrid)', country: 'India', state: null, type: 'festival' },
  { date: '2026-08-15', name: 'Independence Day', country: 'India', state: null, type: 'national' },
  { date: '2026-10-02', name: 'Gandhi Jayanti', country: 'India', state: null, type: 'national' },
  { date: '2026-10-20', name: 'Dussehra / Vijayadashami', country: 'India', state: null, type: 'festival' },
  { date: '2026-11-08', name: 'Diwali / Deepavali', country: 'India', state: null, type: 'festival' },
  { date: '2026-12-25', name: 'Christmas Day', country: 'India', state: null, type: 'national' },

  { date: '2027-01-01', name: "New Year's Day", country: 'India', state: null, type: 'observance' },
  { date: '2027-01-26', name: 'Republic Day', country: 'India', state: null, type: 'national' },
  { date: '2027-03-10', name: 'Eid al-Fitr', country: 'India', state: null, type: 'festival' },
  { date: '2027-03-22', name: 'Holi', country: 'India', state: null, type: 'festival' },
  { date: '2027-03-26', name: 'Good Friday', country: 'India', state: null, type: 'national' },
  { date: '2027-08-15', name: 'Independence Day', country: 'India', state: null, type: 'national' },
  { date: '2027-10-02', name: 'Gandhi Jayanti', country: 'India', state: null, type: 'national' },
  { date: '2027-10-29', name: 'Diwali / Deepavali', country: 'India', state: null, type: 'festival' },
  { date: '2027-12-25', name: 'Christmas Day', country: 'India', state: null, type: 'national' },

  // ---------- INDIA — TAMIL NADU ----------
  { date: '2026-01-15', name: 'Thai Pongal', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2026-01-16', name: 'Thiruvalluvar Day', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2026-01-17', name: 'Uzhavar Thirunal', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2026-02-01', name: 'Thaipusam', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2026-04-14', name: 'Tamil New Year (Puthandu)', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2026-09-14', name: 'Vinayagar Chaturthi', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2026-10-19', name: 'Ayudha Pooja', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2026-11-24', name: 'Karthigai Deepam', country: 'India', state: 'Tamil Nadu', type: 'state' },

  { date: '2027-01-15', name: 'Thai Pongal', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2027-01-16', name: 'Thiruvalluvar Day', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2027-01-17', name: 'Uzhavar Thirunal', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2027-04-14', name: 'Tamil New Year (Puthandu)', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2027-09-04', name: 'Vinayagar Chaturthi', country: 'India', state: 'Tamil Nadu', type: 'state' },
  { date: '2027-10-08', name: 'Ayudha Pooja', country: 'India', state: 'Tamil Nadu', type: 'state' },

  // ---------- INDIA — OTHER STATES ----------
  { date: '2026-01-14', name: 'Makar Sankranti', country: 'India', state: 'Karnataka', type: 'state' },
  { date: '2026-03-19', name: 'Ugadi', country: 'India', state: 'Karnataka', type: 'state' },
  { date: '2026-11-01', name: 'Kannada Rajyotsava', country: 'India', state: 'Karnataka', type: 'state' },
  { date: '2026-03-19', name: 'Gudi Padwa', country: 'India', state: 'Maharashtra', type: 'state' },
  { date: '2026-05-01', name: 'Maharashtra Day', country: 'India', state: 'Maharashtra', type: 'state' },
  { date: '2026-09-14', name: 'Ganesh Chaturthi', country: 'India', state: 'Maharashtra', type: 'state' },
  { date: '2026-04-14', name: 'Vishu', country: 'India', state: 'Kerala', type: 'state' },
  { date: '2026-08-26', name: 'Thiruvonam (Onam)', country: 'India', state: 'Kerala', type: 'state' },
  { date: '2026-04-15', name: 'Pohela Boishakh', country: 'India', state: 'West Bengal', type: 'state' },
  { date: '2026-01-14', name: 'Uttarayan', country: 'India', state: 'Gujarat', type: 'state' },
  { date: '2026-03-19', name: 'Ugadi', country: 'India', state: 'Telangana', type: 'state' },
  { date: '2026-01-14', name: 'Makara Sankranti', country: 'India', state: 'Andhra Pradesh', type: 'state' },
  { date: '2026-03-19', name: 'Ugadi', country: 'India', state: 'Andhra Pradesh', type: 'state' },

  // ---------- UNITED STATES ----------
  { date: '2026-01-01', name: "New Year's Day", country: 'United States', state: null, type: 'national' },
  { date: '2026-07-04', name: 'Independence Day', country: 'United States', state: null, type: 'national' },
  { date: '2026-11-26', name: 'Thanksgiving Day', country: 'United States', state: null, type: 'national' },
  { date: '2026-12-25', name: 'Christmas Day', country: 'United States', state: null, type: 'national' },

  // ---------- UNITED KINGDOM ----------
  { date: '2026-01-01', name: "New Year's Day", country: 'United Kingdom', state: null, type: 'national' },
  { date: '2026-04-03', name: 'Good Friday', country: 'United Kingdom', state: null, type: 'national' },
  { date: '2026-12-25', name: 'Christmas Day', country: 'United Kingdom', state: null, type: 'national' },
  { date: '2026-12-26', name: 'Boxing Day', country: 'United Kingdom', state: null, type: 'national' },

  // ---------- JAPAN ----------
  { date: '2026-01-01', name: "New Year's Day (元日)", country: 'Japan', state: null, type: 'national' },
  { date: '2026-02-11', name: 'National Foundation Day', country: 'Japan', state: null, type: 'national' },
  { date: '2026-04-29', name: 'Showa Day', country: 'Japan', state: null, type: 'national' },
  { date: '2026-05-03', name: 'Constitution Day', country: 'Japan', state: null, type: 'national' },
  { date: '2026-05-05', name: "Children's Day", country: 'Japan', state: null, type: 'national' },
  { date: '2026-11-03', name: 'Culture Day', country: 'Japan', state: null, type: 'national' },
  { date: '2026-11-23', name: 'Labor Thanksgiving Day', country: 'Japan', state: null, type: 'national' },

  // ---------- UAE ----------
  { date: '2026-01-01', name: "New Year's Day", country: 'UAE', state: null, type: 'national' },
  { date: '2026-03-20', name: 'Eid al-Fitr', country: 'UAE', state: null, type: 'festival' },
  { date: '2026-05-27', name: 'Eid al-Adha', country: 'UAE', state: null, type: 'festival' },
  { date: '2026-12-02', name: 'UAE National Day', country: 'UAE', state: null, type: 'national' },

  // ---------- SINGAPORE ----------
  { date: '2026-01-01', name: "New Year's Day", country: 'Singapore', state: null, type: 'national' },
  { date: '2026-02-17', name: 'Chinese New Year', country: 'Singapore', state: null, type: 'festival' },
  { date: '2026-08-09', name: 'National Day', country: 'Singapore', state: null, type: 'national' },
  { date: '2026-11-08', name: 'Deepavali', country: 'Singapore', state: null, type: 'festival' },
  { date: '2026-12-25', name: 'Christmas Day', country: 'Singapore', state: null, type: 'national' },

  // ---------- OTHER ----------
  { date: '2026-01-01', name: "New Year's Day", country: 'Other', state: null, type: 'national' },
  { date: '2026-12-25', name: 'Christmas Day', country: 'Other', state: null, type: 'observance' },
];

export function getHolidaysForDate(dateStr, country = 'India', state = 'Tamil Nadu') {
  if (!dateStr) return [];
  const normCountry = country || 'India';
  return HOLIDAYS.filter((h) => {
    if (h.date !== dateStr) return false;
    if (h.country !== normCountry) return false;
    if (h.state && h.state !== state) return false;
    return true;
  });
}

export function getHolidaysForMonth(year, monthIndex, country = 'India', state = 'Tamil Nadu') {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const map = {};
  HOLIDAYS.forEach((h) => {
    if (!h.date.startsWith(prefix)) return;
    if (h.country !== (country || 'India')) return;
    if (h.state && h.state !== state) return;
    if (!map[h.date]) map[h.date] = [];
    map[h.date].push(h);
  });
  return map;
}
