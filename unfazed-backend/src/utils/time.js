// Timezone helpers built on Intl (no dependencies, so they are easy to unit-test).
// All timestamps are stored in UTC; availability is stored in the therapist's
// local wall-clock time and converted here.

function tzOffsetMs(date, tz) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - (date.getTime() - date.getMilliseconds());
}

// "2026-12-10" + "09:00" in Asia/Kolkata -> real UTC Date
function zonedToUtc(dateStr, hhmm, tz) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - tzOffsetMs(new Date(guess), tz);
  t = guess - tzOffsetMs(new Date(t), tz); // second pass handles DST edges
  return new Date(t);
}

// UTC Date -> local YYYY-MM-DD in a timezone
function utcToLocalDate(date, tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(date)
      .map((x) => [x.type, x.value])
  );
  return `${p.year}-${p.month}-${p.day}`;
}

function dowOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

function eachDate(fromDate, toDate) {
  const out = [];
  let cur = fromDate;
  while (cur <= toDate && out.length < 120) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

function formatInZone(date, tz, opts = {}) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    dateStyle: 'medium',
    timeStyle: 'short',
    ...opts,
  }).format(date);
}

module.exports = { zonedToUtc, utcToLocalDate, dowOf, addDays, eachDate, formatInZone };
