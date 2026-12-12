const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    durationMin: { type: Number, enum: [30, 45, 60, 90], default: 60 },
    price: { type: Number, required: true, min: 0 }, // INR, set by the therapist
    mode: { type: String, enum: ['online', 'in_person'], default: 'online' },
  },
  { _id: true }
);

const therapistSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, default: 'Counselling Psychologist' },
    bio: { type: String, default: '' },
    photoUrl: { type: String, default: '' },
    city: { type: String, default: '' },
    specializations: [{ type: String, trim: true }],
    languages: [{ type: String, trim: true }],
    qualifications: [{ type: String, trim: true }],
    services: [serviceSchema],
    timezone: { type: String, default: 'Asia/Kolkata' },
    // Name of a SubscriptionTierConfig document. Never compared directly in
    // routes - everything goes through entitlementService.canAccess().
    tier: { type: String, default: 'free' },
    acceptingLeads: { type: Boolean, default: true },
  },
  { timestamps: true }
);

therapistSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    slug: this.slug,
    title: this.title,
    bio: this.bio,
    photoUrl: this.photoUrl,
    city: this.city,
    specializations: this.specializations,
    languages: this.languages,
    qualifications: this.qualifications,
    services: this.services,
    timezone: this.timezone,
  };
};

module.exports = mongoose.model('Therapist', therapistSchema);
