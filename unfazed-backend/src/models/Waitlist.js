const mongoose = require('mongoose');

// Stretch goal (Module 2): clients join a waitlist for a day that is full and
// are notified when a slot frees up.
const waitlistSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, index: true },
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    date: { type: String, required: true }, // therapist-local YYYY-MM-DD
    status: { type: String, enum: ['waiting', 'notified', 'removed'], default: 'waiting' },
    notifiedAt: Date,
  },
  { timestamps: true }
);

waitlistSchema.index({ therapist_id: 1, client_id: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Waitlist', waitlistSchema);
