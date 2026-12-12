const mongoose = require('mongoose');

const intakeSchema = new mongoose.Schema(
  {
    // Demographics
    dateOfBirth: Date,
    gender: String,
    occupation: String,
    city: String,
    emergencyContactName: String,
    emergencyContactPhone: String,
    // Presenting concern
    presentingConcern: String,
    concernDuration: String,
    goals: String,
    // History
    previousTherapy: Boolean,
    medicalHistory: String,
    medications: String,
    // Stretch goal: answers to a therapist-defined dynamic form (JSON schema)
    customAnswers: { type: mongoose.Schema.Types.Mixed, default: {} },
    completedAt: Date,
  },
  { _id: false }
);

// Auditable consent record: append-only list, never overwritten.
const consentSchema = new mongoose.Schema(
  {
    version: { type: String, required: true },
    text: { type: String, required: true },
    agreed: { type: Boolean, required: true },
    agreedAt: { type: Date, required: true },
    ip: String,
    userAgent: String,
  },
  { _id: true }
);

const clientSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    password_hash: { type: String, select: false }, // set when the client creates a portal login
    status: { type: String, enum: ['lead', 'active', 'paused', 'discharged'], default: 'active' },
    tags: [{ type: String, trim: true }],
    timezone: { type: String, default: 'Asia/Kolkata' },
    intake: { type: intakeSchema, default: undefined },
    consents: [consentSchema],
    lastSessionAt: Date,
  },
  { timestamps: true }
);

clientSchema.index({ therapist_id: 1, email: 1 }, { unique: true });

clientSchema.virtual('hasConsented').get(function hasConsented() {
  return (this.consents || []).some((c) => c.agreed);
});
clientSchema.virtual('intakeComplete').get(function intakeComplete() {
  return Boolean(this.intake && this.intake.completedAt);
});
clientSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Client', clientSchema);
