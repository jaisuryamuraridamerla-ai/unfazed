const mongoose = require('mongoose');

// A package a therapist sells, e.g. "6 sessions, Rs 1,800 each, valid 90 days"
const packageSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, index: true },
    name: { type: String, required: true, trim: true },
    sessionCount: { type: Number, enum: [3, 6, 12], required: true },
    pricePerSession: { type: Number, required: true, min: 0 },
    validityDays: { type: Number, default: 90, min: 7 },
    durationMin: { type: Number, enum: [30, 45, 60, 90], default: 60 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

packageSchema.virtual('totalPrice').get(function totalPrice() {
  return this.sessionCount * this.pricePerSession;
});
packageSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Package', packageSchema);
