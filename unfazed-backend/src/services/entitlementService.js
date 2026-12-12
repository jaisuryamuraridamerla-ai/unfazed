/**
 * ENTITLEMENT SERVICE - the single source of truth for "can this therapist do X?"
 *
 * Rules (from the project brief):
 *  - No route/component compares tier strings. They call canAccess() / assertAccess().
 *  - All caps, flags and prices come from the SubscriptionTierConfig collection.
 *
 * Feature keys:
 *   activeClients        numeric cap on active clients
 *   packages             feature flag + numeric cap on packages
 *   chat | waitlist | leads | invoices   boolean feature flags
 *   noteTemplate:<FMT>   e.g. noteTemplate:SOAP  (allowed note formats)
 *   analytics:advanced   analytics depth
 */
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const Package = require('../models/Package');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const defaultTiers = require('../config/defaultTiers');

const BOOLEAN_FEATURES = ['chat', 'waitlist', 'leads', 'invoices'];
const CAP_FEATURES = ['activeClients', 'packages'];
const KNOWN_KEYS = [
  'activeClients',
  'packages',
  ...BOOLEAN_FEATURES,
  'noteTemplate:freeform',
  'noteTemplate:SOAP',
  'noteTemplate:DAP',
  'analytics:advanced',
];

class EntitlementError extends Error {
  constructor(result) {
    super(result.message || 'Your plan does not include this feature');
    this.status = 403;
    this.code = 'UPGRADE_REQUIRED';
    this.details = result;
  }
}

/**
 * PURE function: decides access from a tier config + current usage.
 * No database calls, so it is trivially unit-testable.
 */
function evaluate(config, featureKey, current = 0) {
  if (!config) return { allowed: false, featureKey, reason: 'unknown_tier', message: 'Unknown subscription tier' };
  const [kind, arg] = featureKey.split(':');
  const base = { featureKey, tier: config.name };

  if (kind === 'noteTemplate') {
    const ok = (config.noteTemplates || []).includes(arg);
    return { ...base, allowed: ok, reason: ok ? null : 'template_locked', message: ok ? null : `${arg} notes are not included in your plan` };
  }
  if (kind === 'analytics') {
    const ok = arg !== 'advanced' || config.analyticsDepth === 'advanced';
    return { ...base, allowed: ok, reason: ok ? null : 'analytics_depth', message: ok ? null : 'Advanced analytics is not included in your plan' };
  }
  if (CAP_FEATURES.includes(kind)) {
    if (kind === 'packages' && !(config.features && config.features.packages)) {
      return { ...base, allowed: false, reason: 'feature_locked', message: 'Session packages are not included in your plan' };
    }
    const limit = config.caps ? config.caps[kind] : null;
    if (limit === null || limit === undefined) return { ...base, allowed: true, limit: null, current };
    const ok = current < limit;
    return {
      ...base,
      allowed: ok,
      limit,
      current,
      reason: ok ? null : 'cap_reached',
      message: ok ? null : `You have reached your plan limit of ${limit}`,
    };
  }
  if (BOOLEAN_FEATURES.includes(kind)) {
    const ok = Boolean(config.features && config.features[kind]);
    return { ...base, allowed: ok, reason: ok ? null : 'feature_locked', message: ok ? null : `${kind} is not included in your plan` };
  }
  return { ...base, allowed: false, reason: 'unknown_feature', message: `Unknown feature: ${featureKey}` };
}

/** Pick the cheapest higher tier on which a blocked feature would be allowed. */
function findUpgrade(tiers, currentConfig, featureKey, current) {
  return (
    tiers
      .filter((t) => t.rank > currentConfig.rank)
      .sort((a, b) => a.rank - b.rank)
      .find((t) => evaluate(t, featureKey, current).allowed) || null
  );
}

async function ensureDefaultTiers() {
  if ((await SubscriptionTierConfig.estimatedDocumentCount()) === 0) {
    await SubscriptionTierConfig.insertMany(defaultTiers);
    console.log('Seeded default subscription tiers');
  }
}

async function getTierConfig(name) {
  return SubscriptionTierConfig.findOne({ name }).lean();
}

async function currentUsage(therapistId, featureKey) {
  if (featureKey === 'activeClients') return Client.countDocuments({ therapist_id: therapistId, status: 'active' });
  if (featureKey === 'packages') return Package.countDocuments({ therapist_id: therapistId, active: true });
  return 0;
}

/**
 * canAccess(therapistId, featureKey) -> { allowed, reason, limit, current, upgradeTo }
 * EVERY gated route goes through this (directly or via assertAccess / middleware).
 */
async function canAccess(therapistId, featureKey) {
  const therapist = await Therapist.findById(therapistId).select('tier').lean();
  if (!therapist) return { allowed: false, featureKey, reason: 'no_therapist', message: 'Therapist not found' };
  const config = await getTierConfig(therapist.tier);
  const current = await currentUsage(therapistId, featureKey);
  const result = evaluate(config, featureKey, current);
  if (!result.allowed && config) {
    const tiers = await SubscriptionTierConfig.find().lean();
    const up = findUpgrade(tiers, config, featureKey, current);
    result.upgradeTo = up ? { name: up.name, displayName: up.displayName, priceMonthly: up.priceMonthly } : null;
  }
  return result;
}

async function assertAccess(therapistId, featureKey) {
  const result = await canAccess(therapistId, featureKey);
  if (!result.allowed) throw new EntitlementError(result);
  return result;
}

async function getPlatformFeePercent(therapistId) {
  const t = await Therapist.findById(therapistId).select('tier').lean();
  const config = t && (await getTierConfig(t.tier));
  return config ? config.platformFeePercent : 0;
}

/** Everything the frontend needs to render gated UI, computed server-side. */
async function getSummary(therapistId) {
  const therapist = await Therapist.findById(therapistId).select('tier').lean();
  const config = await getTierConfig(therapist.tier);
  const tiers = await SubscriptionTierConfig.find().sort({ rank: 1 }).lean();
  const access = {};
  for (const key of KNOWN_KEYS) {
    const r = await canAccess(therapistId, key);
    access[key] = { allowed: r.allowed, reason: r.reason || null, upgradeTo: r.upgradeTo || null };
  }
  return {
    tier: { name: config.name, displayName: config.displayName, priceMonthly: config.priceMonthly },
    access,
    usage: {
      activeClients: { current: await currentUsage(therapistId, 'activeClients'), limit: config.caps.activeClients },
      packages: { current: await currentUsage(therapistId, 'packages'), limit: config.caps.packages },
    },
    tiers,
  };
}

module.exports = {
  evaluate,
  findUpgrade,
  canAccess,
  assertAccess,
  getPlatformFeePercent,
  getSummary,
  ensureDefaultTiers,
  EntitlementError,
  KNOWN_KEYS,
};
