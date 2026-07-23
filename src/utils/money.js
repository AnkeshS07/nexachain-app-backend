function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/**
 * Normalize a Date to start-of-day in Asia/Kolkata (UTC+5:30),
 * stored as a UTC Date at 00:00:00.000 of that calendar day in IST terms
 * by converting IST calendar date back to UTC midnight of that date label.
 * For idempotency we use YYYY-MM-DD string key as Date.UTC(y,m,d).
 */
function toDayKey(date = new Date(), timeZone = 'Asia/Kolkata') {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  // en-CA yields YYYY-MM-DD
  return fmt.format(date);
}

function dayKeyToDate(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function startOfDay(date = new Date(), timeZone = 'Asia/Kolkata') {
  return dayKeyToDate(toDayKey(date, timeZone));
}

module.exports = {
  round2,
  addDays,
  toDayKey,
  dayKeyToDate,
  startOfDay,
};
