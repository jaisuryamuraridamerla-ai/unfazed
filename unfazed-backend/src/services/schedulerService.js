// Lightweight in-process scheduler (no extra dependency). Every minute it:
//  1. releases unpaid bookings whose payment hold expired
//  2. sends 24-hour reminders
//  3. marks finished sessions complete and sends post-session follow-ups
const Session = require('../models/Session');
const ClientPackage = require('../models/ClientPackage');
const notificationService = require('./notificationService');
const { notifyWaitlistForSession } = require('./waitlistService');

const HOUR = 3600 * 1000;

async function releaseExpiredHolds(now = new Date()) {
  const expired = await Session.find({ status: 'booked', payment_status: 'pending', holdExpiresAt: { $lt: now } });
  for (const s of expired) {
    s.status = 'cancelled';
    s.occupiesSlot = false;
    await s.save();
    await notifyWaitlistForSession(s);
  }
  return expired.length;
}

async function sendReminders(now = new Date()) {
  const upcoming = await Session.find({
    status: 'booked',
    payment_status: { $in: ['paid', 'package', 'waived'] },
    reminderSentAt: { $exists: false },
    start: { $gt: now, $lte: new Date(now.getTime() + 24 * HOUR) },
  }).populate('client_id therapist_id');
  for (const s of upcoming) {
    notificationService.emit('session.reminder', { session: s, client: s.client_id, therapist: s.therapist_id });
    s.reminderSentAt = now;
    await s.save();
  }
  return upcoming.length;
}

async function sendFollowUps(now = new Date()) {
  const done = await Session.find({
    status: 'booked',
    payment_status: { $in: ['paid', 'package', 'waived'] },
    end: { $lt: now },
  }).populate('client_id therapist_id');
  for (const s of done) {
    s.status = 'completed'; // therapist can still switch it to no_show afterwards
    s.followUpSentAt = now;
    await s.save();
    await require('../models/Client').updateOne({ _id: s.client_id._id }, { lastSessionAt: s.end });
    notificationService.emit('session.followup', { session: s, client: s.client_id, therapist: s.therapist_id });
  }
  return done.length;
}

async function expirePackages(now = new Date()) {
  await ClientPackage.updateMany({ status: 'active', expiresAt: { $lt: now } }, { status: 'expired' });
}

async function tick() {
  try {
    await releaseExpiredHolds();
    await sendReminders();
    await sendFollowUps();
    await expirePackages();
  } catch (err) {
    console.error('Scheduler tick failed:', err.message);
  }
}

function startScheduler() {
  setInterval(tick, 60 * 1000).unref();
  console.log('Scheduler started (holds, reminders, follow-ups)');
}

module.exports = { startScheduler, tick, releaseExpiredHolds, sendReminders, sendFollowUps };
