const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, index: true },
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    service_id: { type: mongoose.Schema.Types.ObjectId },
    serviceTitle: String,
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    durationMin: { type: Number, required: true },
    status: {
      type: String,
      enum: ['booked', 'completed', 'cancelled', 'no_show'],
      default: 'booked',
    },
    price: { type: Number, default: 0 },
    payment_status: {
      type: String,
      enum: ['pending', 'paid', 'package', 'refunded', 'waived'],
      default: 'pending',
    },
    payment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    client_package_id: { type: mongoose.Schema.Types.ObjectId, ref: 'ClientPackage' },
    // Unpaid bookings hold the slot only until this time
    holdExpiresAt: Date,
    // True while the session occupies the calendar. Used by the unique index below.
    occupiesSlot: { type: Boolean, default: true },
    meetingLink: String,
    reminderSentAt: Date,
    followUpSentAt: Date,
  },
  { timestamps: true }
);

// Database-level double-booking guard: two sessions that occupy a slot can never
// share the same therapist + start time, even if two requests race each other.
sessionSchema.index(
  { therapist_id: 1, start: 1 },
  { unique: true, partialFilterExpression: { occupiesSlot: true } }
);
sessionSchema.index({ therapist_id: 1, start: 1, end: 1 });

module.exports = mongoose.model('Session', sessionSchema);
