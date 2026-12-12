const Waitlist = require('../models/Waitlist');
const Therapist = require('../models/Therapist');
const notificationService = require('./notificationService');
const { utcToLocalDate } = require('../utils/time');

// When a booking is cancelled/expired, tell everyone waiting on that day.
async function notifyWaitlistForSession(session) {
  const therapist = await Therapist.findById(session.therapist_id);
  if (!therapist) return 0;
  const date = utcToLocalDate(new Date(session.start), therapist.timezone);
  const waiting = await Waitlist.find({ therapist_id: therapist._id, date, status: 'waiting' }).populate('client_id');
  for (const w of waiting) {
    notificationService.emit('waitlist.slot_free', { client: w.client_id, therapist, date });
    w.status = 'notified';
    w.notifiedAt = new Date();
    await w.save();
  }
  return waiting.length;
}

module.exports = { notifyWaitlistForSession };
