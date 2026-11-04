/**
 * Helpers for the posted / closing dates of a job listing.
 * Job boards rarely expose a closing date as structured data, so it is
 * recovered from the description text when the employer wrote one.
 */

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const KEYWORD_RE = '(?:closing\\s+date|closes?(?:\\s+on)?|deadline(?:\\s+to\\s+apply)?|apply\\s+(?:by|before)|last\\s+date(?:\\s+(?:to|for)\\s+(?:apply(?:ing)?|applications?))?|applications?\\s+(?:close|closes|due|deadline)(?:\\s+on)?)';
const SEPARATOR_RE = '[\\s:\\-–—]*(?:is|on|by|before)?[\\s:\\-–—]*';

const DATE_PATTERNS = [
  // 30 November 2026 / 30th Nov, 2026 / 30 Nov (no year)
  { re: new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\.?(?:,?\\s+(\\d{4}))?`, 'i'), parse: m => build(m[3], monthIndex(m[2]), m[1]) },
  // November 30, 2026 / Nov 30th / Nov 30 (no year)
  { re: new RegExp(`${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`, 'i'), parse: m => build(m[3], monthIndex(m[1]), m[2]) },
  // 2026-11-30
  { re: /(\d{4})-(\d{2})-(\d{2})/, parse: m => build(m[1], Number(m[2]) - 1, m[3]) },
  // 30/11/2026 or 30-11-2026 (day first, as used in Pakistan and most job boards outside the US)
  { re: /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/, parse: m => build(m[3], Number(m[2]) - 1, m[1]) }
];

function monthIndex(name) { return MONTHS[name.slice(0, 3).toLowerCase()]; }

function build(year, month, day) {
  if (month === undefined || month < 0 || month > 11) return null;
  const d = Number(day);
  if (!d || d > 31) return null;
  return { year: year ? Number(year) : null, month, day: d };
}

/**
 * Best-effort extraction of an application deadline from free text.
 * @returns {Date|undefined}
 */
function extractClosingDate(text, { postedAt, now = new Date() } = {}) {
  if (!text || typeof text !== 'string') return undefined;
  const keyword = new RegExp(`${KEYWORD_RE}${SEPARATOR_RE}([^\\n]{0,40})`, 'ig');
  const earliest = new Date((postedAt ? new Date(postedAt) : now).getTime() - 86400000);
  const latest = new Date(now.getTime() + 366 * 86400000);
  let match;
  while ((match = keyword.exec(text))) {
    for (const pattern of DATE_PATTERNS) {
      const found = pattern.re.exec(match[1]);
      const parts = found && pattern.parse(found);
      if (!parts) continue;
      let year = parts.year ?? now.getFullYear();
      let date = new Date(Date.UTC(year, parts.month, parts.day, 23, 59, 59));
      // A deadline written without a year that has already passed means next year.
      if (!parts.year && date < earliest) date = new Date(Date.UTC(year + 1, parts.month, parts.day, 23, 59, 59));
      if (date.getUTCMonth() !== parts.month) continue; // e.g. 31 Feb rolled over
      if (date >= earliest && date <= latest) return date;
    }
  }
  return undefined;
}

/**
 * Converts relative phrases such as "3 days ago", "yesterday" or "just posted"
 * into an absolute date.
 * @returns {Date|undefined}
 */
function parsePostedAt(value, now = new Date()) {
  const text = String(value || '').toLowerCase();
  if (!text) return undefined;
  if (/just\s+posted|today|few\s+(?:minutes|seconds)/.test(text)) return now;
  if (/yesterday/.test(text)) return new Date(now.getTime() - 86400000);
  const unit = text.match(/(\d+)\+?\s*(minute|hour|day|week|month)/);
  if (!unit) return undefined;
  const ms = { minute: 60000, hour: 3600000, day: 86400000, week: 7 * 86400000, month: 30 * 86400000 }[unit[2]];
  return new Date(now.getTime() - Number(unit[1]) * ms);
}

module.exports = { extractClosingDate, parsePostedAt };
