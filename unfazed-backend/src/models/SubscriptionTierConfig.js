const mongoose = require('mongoose');

// Every tier limit and price lives HERE, in the database - never in code.
// Change a cap or a price by editing a document, not by redeploying.
const subscriptionTierConfigSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, lowercase: true }, // "free", "pro", "premium"
    displayName: { type: String, required: true },
    rank: { type: Number, required: true }, // ordering for "upgrade to the next tier" suggestions
    priceMonthly: { type: Number, default: 0 }, // INR
    platformFeePercent: { type: Number, default: 0 }, // % of each client payment kept by the platform
    caps: {
      activeClients: { type: Number, default: null }, // null = unlimited
      packages: { type: Number, default: null },
    },
    features: {
      chat: { type: Boolean, default: false },
      packages: { type: Boolean, default: false },
      waitlist: { type: Boolean, default: false },
      leads: { type: Boolean, default: false },
      invoices: { type: Boolean, default: true },
    },
    noteTemplates: { type: [String], default: ['freeform'] }, // freeform | SOAP | DAP
    analyticsDepth: { type: String, enum: ['basic', 'advanced'], default: 'basic' },
    highlights: [String], // marketing bullets for the pricing UI
  },
  { timestamps: true }
);

module.exports = mongoose.model('SubscriptionTierConfig', subscriptionTierConfigSchema);
