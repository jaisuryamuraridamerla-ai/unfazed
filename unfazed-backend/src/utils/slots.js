const { zonedToUtc, dowOf, eachDate } = require('./time');

const MIN = 60 * 1000;

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart;
}

function windowsForDate(availability, dateStr) {
  const override = (availability.overrides || []).find((o) => o.date === dateStr);
  if (override) return override.windows || []; // empty array = day off
  const day = (availability.weekly || []).find((w) => w.dayOfWeek === dowOf(dateStr));
  return day ? day.windows || [] : [];
}

/**
 * Pure slot generator (no DB) so it can be unit-tested.
 *
 * availability: { timezone, weekly[], overrides[], blocked[], bufferMin, minNoticeHours }
 * sessions: [{ start: Date, end: Date }] that currently occupy the calendar
 * Returns { slots: [{start, end, date}], days: [{date, total, open}] }
 *  - total = slots that exist that day (ignoring bookings)
 *  - open  = slots still free. A day with total > 0 and open === 0 is "full".
 */
function generateSlots({ availability, fromDate, toDate, durationMin, sessions = [], now = new Date() }) {
  const tz = availability.timezone || 'Asia/Kolkata';
  const buffer = availability.bufferMin || 0;
  const earliest = now.getTime() + (availability.minNoticeHours || 0) * 60 * MIN;
  const blocked = (availability.blocked || []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));

  const slots = [];
  const days = [];

  for (const date of eachDate(fromDate, toDate)) {
    let total = 0;
    let open = 0;
    for (const w of windowsForDate(availability, date)) {
      const winStart = zonedToUtc(date, w.start, tz).getTime();
      const winEnd = zonedToUtc(date, w.end, tz).getTime();
      for (let t = winStart; t + durationMin * MIN <= winEnd; t += (durationMin + buffer) * MIN) {
        const start = new Date(t);
        const end = new Date(t + durationMin * MIN);
        if (t < earliest) continue;
        if (blocked.some((b) => overlaps(start, end, b.start, b.end))) continue;
        total += 1;
        // a booked session also claims the buffer time around it
        const clash = sessions.some((s) =>
          overlaps(start, end, new Date(new Date(s.start).getTime() - buffer * MIN), new Date(new Date(s.end).getTime() + buffer * MIN))
        );
        if (clash) continue;
        open += 1;
        slots.push({ start: start.toISOString(), end: end.toISOString(), date });
      }
    }
    days.push({ date, total, open });
  }
  return { slots, days };
}

module.exports = { generateSlots, windowsForDate, overlaps };
