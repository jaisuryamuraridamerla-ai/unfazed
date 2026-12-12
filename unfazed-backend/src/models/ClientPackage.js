const mongoose = require('mongoose');

// A package a client has bought (or is in the middle of buying)
const clientPackageSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, index: true },
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    package_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    name: String,
    sessionsTotal: { type: Number, required: true },
    sessionsUsed: { type: Number, default: 0 },
    pricePerSession: Number,
    durationMin: Number,
    status: { type: String, enum: ['pending_payment', 'active', 'exhausted', 'expired'], default: 'pending_payment' },
    purchasedAt: Date,
    expiresAt: Date,
    payment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
  },
  { timestamps: true }
);

clientPackageSchema.virtual('sessionsRemaining').get(function sessionsRemaining() {
  return Math.max(0, this.sessionsTotal - this.sessionsUsed);
});
clientPackageSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('ClientPackage', clientPackageSchema);
