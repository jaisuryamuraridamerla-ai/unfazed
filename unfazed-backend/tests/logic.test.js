// Run with: npm test   (uses Node's built-in test runner, no database needed)
const test = require('node:test');
const assert = require('node:assert');

const { zonedToUtc, utcToLocalDate, addDays } = require('../src/utils/time');
const { generateSlots } = require('../src/utils/slots');
const { slugify, isValidSlug } = require('../src/utils/generateSlug');
const { evaluate } = require('../src/services/entitlementService');
const { serializeNotesForClient } = require('../src/utils/noteSerializer');
const { scoreTherapist } = require('../src/services/leadDistributionService');
const { splitGst } = require('../src/services/invoiceService');
const defaultTiers = require('../src/config/defaultTiers');

const [free, pro, premium] = defaultTiers;

test('IST 09:00 converts to 03:30 UTC', () => {
  assert.strictEqual(zonedToUtc('2026-12-10', '09:00', 'Asia/Kolkata').toISOString(), '2026-12-10T03:30:00.000Z');
});

test('UTC instant maps back to the local date in another timezone', () => {
  assert.strictEqual(utcToLocalDate(new Date('2026-12-10T20:00:00Z'), 'Asia/Kolkata'), '2026-12-11');
  assert.strictEqual(utcToLocalDate(new Date('2026-12-10T20:00:00Z'), 'America/New_York'), '2026-12-10');
  assert.strictEqual(addDays('2026-12-31', 1), '2027-01-01');
});

const availability = {
  timezone: 'Asia/Kolkata',
  weekly: [{ dayOfWeek: 4, windows: [{ start: '10:00', end: '12:00' }] }], // Thursday
  overrides: [],
  blocked: [],
  bufferMin: 0,
  minNoticeHours: 0,
};
const longAgo = new Date('2026-01-01T00:00:00Z');

test('generates slots inside the weekly window', () => {
  const { slots } = generateSlots({ availability, fromDate: '2026-12-10', toDate: '2026-12-10', durationMin: 60, now: longAgo });
  assert.deepStrictEqual(slots.map((s) => s.start), ['2026-12-10T04:30:00.000Z', '2026-12-10T05:30:00.000Z']);
});

test('a booked slot disappears and its day reports open < total', () => {
  const booked = [{ start: new Date('2026-12-10T04:30:00Z'), end: new Date('2026-12-10T05:30:00Z') }];
  const { slots, days } = generateSlots({ availability, fromDate: '2026-12-10', toDate: '2026-12-10', durationMin: 60, sessions: booked, now: longAgo });
  assert.strictEqual(slots.length, 1);
  assert.deepStrictEqual(days[0], { date: '2026-12-10', total: 2, open: 1 });
});

test('a fully booked day is reported as full (waitlist trigger)', () => {
  const booked = [{ start: new Date('2026-12-10T04:30:00Z'), end: new Date('2026-12-10T06:30:00Z') }];
  const { days } = generateSlots({ availability, fromDate: '2026-12-10', toDate: '2026-12-10', durationMin: 60, sessions: booked, now: longAgo });
  assert.strictEqual(days[0].total, 2);
  assert.strictEqual(days[0].open, 0);
});

test('day-off override removes all slots; blocked time removes overlapping ones', () => {
  const off = { ...availability, overrides: [{ date: '2026-12-10', windows: [] }] };
  assert.strictEqual(generateSlots({ availability: off, fromDate: '2026-12-10', toDate: '2026-12-10', durationMin: 60, now: longAgo }).slots.length, 0);
  const blocked = { ...availability, blocked: [{ start: new Date('2026-12-10T05:00:00Z'), end: new Date('2026-12-10T06:00:00Z') }] };
  assert.strictEqual(generateSlots({ availability: blocked, fromDate: '2026-12-10', toDate: '2026-12-10', durationMin: 60, now: longAgo }).slots.length, 0);
});

test('buffer time claims space around a booking; minimum notice hides near-term slots', () => {
  const buffered = { ...availability, bufferMin: 15 };
  const booked = [{ start: new Date('2026-12-10T04:30:00Z'), end: new Date('2026-12-10T05:30:00Z') }];
  const r = generateSlots({ availability: buffered, fromDate: '2026-12-10', toDate: '2026-12-10', durationMin: 60, sessions: booked, now: longAgo });
  assert.strictEqual(r.slots.length, 0); // 2nd slot starts at 05:45 but buffer blocks until 05:45 -> overlaps by rule; 60+15 step leaves no room
  const notice = { ...availability, minNoticeHours: 24 };
  const r2 = generateSlots({ availability: notice, fromDate: '2026-12-10', toDate: '2026-12-10', durationMin: 60, now: new Date('2026-12-10T00:00:00Z') });
  assert.strictEqual(r2.slots.length, 0);
});

test('slug helpers', () => {
  assert.strictEqual(slugify('Dr. Meera Sharma'), 'dr-meera-sharma');
  assert.ok(isValidSlug('dr-sharma'));
  assert.ok(!isValidSlug('api'));
  assert.ok(!isValidSlug('Bad Slug'));
});

test('entitlement: client cap comes from config and upgrades unlock it', () => {
  assert.strictEqual(evaluate(free, 'activeClients', 4).allowed, true);
  const blocked = evaluate(free, 'activeClients', 5);
  assert.strictEqual(blocked.allowed, false);
  assert.strictEqual(blocked.reason, 'cap_reached');
  assert.strictEqual(evaluate(pro, 'activeClients', 5).allowed, true);
  assert.strictEqual(evaluate(premium, 'activeClients', 100000).allowed, true); // null cap = unlimited
});

test('entitlement: note templates, analytics depth, feature flags', () => {
  assert.strictEqual(evaluate(free, 'noteTemplate:SOAP').allowed, false);
  assert.strictEqual(evaluate(pro, 'noteTemplate:SOAP').allowed, true);
  assert.strictEqual(evaluate(pro, 'noteTemplate:DAP').allowed, false);
  assert.strictEqual(evaluate(premium, 'noteTemplate:DAP').allowed, true);
  assert.strictEqual(evaluate(pro, 'analytics:advanced').allowed, false);
  assert.strictEqual(evaluate(premium, 'analytics:advanced').allowed, true);
  assert.strictEqual(evaluate(free, 'chat').allowed, false);
  assert.strictEqual(evaluate(pro, 'chat').allowed, true);
  assert.strictEqual(evaluate(free, 'packages', 0).allowed, false);
  assert.strictEqual(evaluate(pro, 'packages', 3).allowed, false); // cap of 3 reached
  assert.strictEqual(evaluate(free, 'nonsense').allowed, false);
});

test('private notes can never reach a client-facing serializer', () => {
  const notes = [
    { _id: 1, type: 'private', title: 'secret', content: 'clinical', therapist_id: 'x' },
    { _id: 2, type: 'shared', title: 'homework', content: 'breathe', therapist_id: 'x', session_id: 's' },
  ];
  const out = serializeNotesForClient(notes);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].title, 'homework');
  assert.ok(!('type' in out[0]) && !('therapist_id' in out[0]) && !('session_id' in out[0]));
});

test('lead scoring prefers matching specialization and language', () => {
  const t = { specializations: ['Anxiety'], languages: ['Telugu'] };
  assert.ok(scoreTherapist(t, { concern: 'anxiety', language: 'telugu' }, 0) > scoreTherapist(t, { concern: 'career' }, 0));
});

test('GST split adds back up to the total', () => {
  const g = splitGst(1180, 18);
  assert.strictEqual(g.taxable, 1000);
  assert.strictEqual(g.gst, 180);
  assert.strictEqual(g.cgst + g.sgst, 180);
});
