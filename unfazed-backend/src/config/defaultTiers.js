// Default subscription tiers. These are DATA that gets written into the
// SubscriptionTierConfig collection (on first start and by the seed script).
// After that the database is the source of truth: edit documents there to change
// a cap, a flag or a price - application code never reads this file at runtime
// except to fill an empty collection.

module.exports = [
  {
    name: 'free',
    displayName: 'Starter',
    rank: 1,
    priceMonthly: 0,
    platformFeePercent: 5,
    caps: { activeClients: 5, packages: 0 },
    features: { chat: false, packages: false, waitlist: false, leads: false, invoices: true },
    noteTemplates: ['freeform'],
    analyticsDepth: 'basic',
    highlights: ['Up to 5 active clients', 'Branded booking link', 'Freeform notes', 'Basic analytics'],
  },
  {
    name: 'pro',
    displayName: 'Pro',
    rank: 2,
    priceMonthly: 999,
    platformFeePercent: 3,
    caps: { activeClients: 30, packages: 3 },
    features: { chat: true, packages: true, waitlist: true, leads: false, invoices: true },
    noteTemplates: ['freeform', 'SOAP'],
    analyticsDepth: 'basic',
    highlights: ['Up to 30 active clients', 'In-app chat', 'Session packages', 'SOAP notes', 'Waitlist'],
  },
  {
    name: 'premium',
    displayName: 'Premium',
    rank: 3,
    priceMonthly: 2499,
    platformFeePercent: 1.5,
    caps: { activeClients: null, packages: null },
    features: { chat: true, packages: true, waitlist: true, leads: true, invoices: true },
    noteTemplates: ['freeform', 'SOAP', 'DAP'],
    analyticsDepth: 'advanced',
    highlights: ['Unlimited clients', 'Advanced analytics', 'SOAP + DAP notes', 'Lead distribution', 'Lowest platform fee'],
  },
];
