const mongoose = require('mongoose');

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const windowSchema = new mongoose.Schema(
  {
    start: { type: String, match: HHMM, required: true }, // "09:00" in therapist's timezone
    end: { type: String, match: HHMM, required: true }, // "13:00"
  },
  { _id: false }
);

const weeklySchema = new mongoose.Schema(
  {
    dayOfWeek: { type: Number, min: 0, max: 6, required: true }, // 0 = Sunday
    windows: [windowSchema],
  },
  { _id: false }
);

const overrideSchema = new mongoose.Schema(
  {
    date: { type: String, match: /^\d{4}-\d{2}-\d{2}$/, required: true }, // therapist-local date
    windows: [windowSchema], // empty array = day off
  },
  { _id: false }
);

const blockedSchema = new mongoose.Schema(
  {
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    reason: { type: String, default: '' },
  },
  { _id: true }
);

const availabilitySchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, unique: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    weekly: [weeklySchema],
    overrides: [overrideSchema],
    blocked: [blockedSchema],
    bufferMin: { type: Number, default: 10, min: 0, max: 60 },
    sessionDurations: { type: [Number], default: [60] }, // allowed: 30/45/60/90
    minNoticeHours: { type: Number, default: 4 },
    bookingWindowDays: { type: Number, default: 30 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Availability', availabilitySchema);
