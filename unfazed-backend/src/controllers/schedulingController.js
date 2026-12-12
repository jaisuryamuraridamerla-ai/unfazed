const Availability = require('../models/Availability');
const Session = require('../models/Session');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const ClientPackage = require('../models/ClientPackage');
const Waitlist = require('../models/Waitlist');
const h = require('../utils/asyncHandler');
const { generateSlots } = require('../utils/slots');
const { utcToLocalDate, addDays } = require('../utils/time');
const notificationService = require('../services/notificationService');
const { notifyWaitlistForSession } = require('../services/waitlistService');

const ALLOWED_DURATIONS = [30, 45, 60, 90];
const OCCUPYING = { occupiesSlot: true };

// ---------- Therapist: availability ----------

exports.getAvailability = h(async (req, res) => {
  let a = await Availability.findOne({ therapist_id: req.therapist._id });
  if (!a) a = await Availability.create({ therapist_id: req.therapist._id, timezone: req.therapist.timezone });
  res.json({ availability: a });
});

exports.updateAvailability = h(async (req, res) => {
  const { weekly, overrides, blocked, bufferMin, sessionDurations, minNoticeHours, bookingWindowDays } = req.body;
  const a = (await Availability.findOne({ therapist_id: req.therapist._id })) || new Availability({ therapist_id: req.therapist._id });

  if (sessionDurations) {
    if (!sessionDurations.length || !sessionDurations.every((d) => ALLOWED_DURATIONS.includes(d))) {
      return res.status(400).json({ message: 'Session durations must be from 30, 45, 60, 90 minutes' });
    }
    a.sessionDurations = sessionDurations;
  }
  if (weekly) {
    for (const day of weekly) {
      for (const w of day.windows || []) if (w.start >= w.end) return res.status(400).json({ message: 'Each window must end after it starts' });
    }
    a.weekly = weekly;
  }
  if (overrides) a.overrides = overrides;
  if (blocked) a.blocked = blocked;
  if (bufferMin !== undefined) a.bufferMin = bufferMin;
  if (minNoticeHours !== undefined) a.minNoticeHours = minNoticeHours;
  if (bookingWindowDays !== undefined) a.bookingWindowDays = bookingWindowDays;
  a.timezone = req.therapist.timezone;
  await a.save();
  res.json({ availability: a });
});

// ---------- Public: open slots ----------

async function loadSlots({ therapist, availability, fromDate, toDate, durationMin }) {
  const rangeStart = new Date(Date.parse(`${addDays(fromDate, -1)}T00:00:00Z`));
  const rangeEnd = new Date(Date.parse(`${addDays(toDate, 2)}T00:00:00Z`));
  const sessions = await Session.find({
    therapist_id: therapist._id,
    ...OCCUPYING,
    start: { $lt: rangeEnd },
    end: { $gt: rangeStart },
  }).select('start end');
  return generateSlots({ availability, fromDate, toDate, durationMin, sessions });
}

exports.publicSlots = h(async (req, res) => {
  const therapist = await Therapist.findOne({ slug: req.params.slug.toLowerCase() });
  if (!therapist) return res.status(404).json({ message: 'Therapist not found' });
  const availability = await Availability.findOne({ therapist_id: therapist._id });
  if (!availability) return res.json({ timezone: therapist.timezone, slots: [], days: [] });

  const today = utcToLocalDate(new Date(), availability.timezone);
  const maxDate = addDays(today, availability.bookingWindowDays);
  let fromDate = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : today;
  let toDate = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : addDays(fromDate, 13);
  if (fromDate < today) fromDate = today;
  if (toDate > maxDate) toDate = maxDate;
  if (toDate > addDays(fromDate, 42)) toDate = addDays(fromDate, 42);

  const durationMin = Number(req.query.duration) || availability.sessionDurations[0];
  if (!availability.sessionDurations.includes(durationMin)) return res.status(400).json({ message: 'Duration not offered' });

  const { slots, days } = await loadSlots({ therapist, availability, fromDate, toDate, durationMin });
  res.json({ timezone: availability.timezone, durationMin, durations: availability.sessionDurations, slots, days });
});

// ---------- Client: booking ----------

exports.book = h(async (req, res) => {
  const client = req.client;
  const therapist = await Therapist.findById(client.therapist_id);
  const availability = await Availability.findOne({ therapist_id: therapist._id });
  if (!availability) return res.status(400).json({ message: 'Therapist has not set availability' });

  // Compliance: consent + intake before session one
  if (!client.hasConsented || !client.intakeComplete) {
    return res.status(428).json({ message: 'Please complete the intake form and consent before booking', code: 'ONBOARDING_REQUIRED' });
  }

  const start = new Date(req.body.start);
  if (Number.isNaN(start.getTime())) return res.status(400).json({ message: 'Invalid start time' });

  let durationMin;
  let price = 0;
  let serviceTitle = 'Therapy session';
  let serviceId;
  let packageDoc = null;

  if (req.body.clientPackageId) {
    packageDoc = await ClientPackage.findOne({ _id: req.body.clientPackageId, client_id: client._id });
    if (!packageDoc) return res.status(404).json({ message: 'Package not found' });
    durationMin = packageDoc.durationMin;
    serviceTitle = `${packageDoc.name} (package)`;
  } else {
    const service = therapist.services.id(req.body.serviceId);
    if (!service) return res.status(400).json({ message: 'Please choose a service' });
    durationMin = service.durationMin;
    price = service.price;
    serviceTitle = service.title;
    serviceId = service._id;
  }
  if (!availability.sessionDurations.includes(durationMin)) return res.status(400).json({ message: 'This duration is not currently offered' });

  // Re-validate against the live slot list (never trust the client's clock)
  const localDate = utcToLocalDate(start, availability.timezone);
  const { slots } = await loadSlots({ therapist, availability, fromDate: localDate, toDate: localDate, durationMin });
  if (!slots.some((s) => new Date(s.start).getTime() === start.getTime())) {
    return res.status(409).json({ message: 'That slot is no longer available. Please pick another.', code: 'SLOT_TAKEN' });
  }

  // Redeem a package session atomically so two tabs cannot overspend it
  if (packageDoc) {
    const used = await ClientPackage.findOneAndUpdate(
      {
        _id: packageDoc._id,
        status: 'active',
        expiresAt: { $gt: new Date() },
        $expr: { $lt: ['$sessionsUsed', '$sessionsTotal'] },
      },
      { $inc: { sessionsUsed: 1 } },
      { new: true }
    );
    if (!used) return res.status(400).json({ message: 'Package is expired or has no sessions left' });
    if (used.sessionsUsed >= used.sessionsTotal) {
      used.status = 'exhausted';
      await used.save();
    }
  }

  const holdMinutes = Number(process.env.BOOKING_HOLD_MINUTES) || 15;
  const needsPayment = !packageDoc && price > 0;
  let session;
  try {
    session = await Session.create({
      therapist_id: therapist._id,
      client_id: client._id,
      service_id: serviceId,
      serviceTitle,
      start,
      end: new Date(start.getTime() + durationMin * 60000),
      durationMin,
      price,
      status: 'booked',
      payment_status: packageDoc ? 'package' : needsPayment ? 'pending' : 'waived',
      client_package_id: packageDoc ? packageDoc._id : undefined,
      holdExpiresAt: needsPayment ? new Date(Date.now() + holdMinutes * 60000) : undefined,
    });
  } catch (err) {
    if (packageDoc) await ClientPackage.updateOne({ _id: packageDoc._id }, { $inc: { sessionsUsed: -1 }, status: 'active' });
    if (err.code === 11000) {
      // The unique index caught a race: someone else grabbed the slot first
      return res.status(409).json({ message: 'That slot was just booked by someone else.', code: 'SLOT_TAKEN' });
    }
    throw err;
  }

  if (!needsPayment) notificationService.emit('booking.confirmed', { session, client, therapist });
  res.status(201).json({ session, needsPayment, holdMinutes: needsPayment ? holdMinutes : 0 });
});

exports.mySessions = h(async (req, res) => {
  const sessions = await Session.find({ client_id: req.client._id }).sort({ start: -1 });
  res.json({ sessions });
});

exports.cancelMine = h(async (req, res) => {
  const session = await Session.findOne({ _id: req.params.id, client_id: req.client._id });
  if (!session) return res.status(404).json({ message: 'Session not found' });
  if (session.status !== 'booked') return res.status(400).json({ message: 'Only upcoming sessions can be cancelled' });
  await releaseSession(session);
  const therapist = await Therapist.findById(session.therapist_id);
  notificationService.emit('session.cancelled', { session, client: req.client, therapist });
  res.json({ session });
});

async function releaseSession(session) {
  session.status = 'cancelled';
  session.occupiesSlot = false;
  await session.save();
  if (session.client_package_id) {
    await ClientPackage.updateOne({ _id: session.client_package_id }, { $inc: { sessionsUsed: -1 }, status: 'active' });
  }
  await notifyWaitlistForSession(session);
}

// ---------- Therapist: calendar ----------

exports.listSessions = h(async (req, res) => {
  const q = { therapist_id: req.therapist._id };
  if (req.query.from || req.query.to) {
    q.start = {};
    if (req.query.from) q.start.$gte = new Date(req.query.from);
    if (req.query.to) q.start.$lte = new Date(req.query.to);
  }
  if (req.query.status) q.status = req.query.status;
  const sessions = await Session.find(q).sort({ start: 1 }).populate('client_id', 'name email');
  res.json({ sessions });
});

exports.updateStatus = h(async (req, res) => {
  const { status } = req.body;
  if (!['completed', 'no_show', 'cancelled'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
  const session = await Session.findOne({ _id: req.params.id, therapist_id: req.therapist._id });
  if (!session) return res.status(404).json({ message: 'Session not found' });

  if (status === 'cancelled') await releaseSession(session);
  else {
    session.status = status;
    await session.save();
    if (status === 'completed') await Client.updateOne({ _id: session.client_id }, { lastSessionAt: session.end });
  }
  res.json({ session });
});

// ---------- Waitlist (stretch, gated by the 'waitlist' entitlement) ----------

exports.joinWaitlist = h(async (req, res) => {
  const { date } = req.body;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return res.status(400).json({ message: 'Valid date required' });
  const entry = await Waitlist.findOneAndUpdate(
    { therapist_id: req.client.therapist_id, client_id: req.client._id, date },
    { status: 'waiting' },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.status(201).json({ waitlist: entry });
});

exports.myWaitlist = h(async (req, res) => {
  res.json({ waitlist: await Waitlist.find({ client_id: req.client._id, status: 'waiting' }) });
});
