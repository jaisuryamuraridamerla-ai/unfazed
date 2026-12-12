const Therapist = require('../models/Therapist');
const Package = require('../models/Package');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const h = require('../utils/asyncHandler');
const { isSlugAvailable, isValidSlug } = require('../utils/generateSlug');
const entitlementService = require('../services/entitlementService');

exports.slugAvailable = h(async (req, res) => {
  const slug = String(req.query.slug || '').toLowerCase();
  const exclude = req.therapist ? req.therapist._id : undefined;
  res.json({ slug, valid: isValidSlug(slug), available: await isSlugAvailable(slug, exclude) });
});

exports.publicProfile = h(async (req, res) => {
  const therapist = await Therapist.findOne({ slug: req.params.slug.toLowerCase() });
  if (!therapist) return res.status(404).json({ message: 'Profile not found' });
  const packages = await Package.find({ therapist_id: therapist._id, active: true });
  // Packages are only shown if the therapist's plan includes them
  const pkgAccess = await entitlementService.canAccess(therapist._id, 'packages');
  const chat = await entitlementService.canAccess(therapist._id, 'chat');
  res.json({
    therapist: therapist.toPublic(),
    packages: packages.length && pkgAccess.reason !== 'feature_locked' ? packages : [],
    features: { chat: chat.allowed },
  });
});

const EDITABLE = ['name', 'title', 'bio', 'photoUrl', 'city', 'specializations', 'languages', 'qualifications', 'services', 'timezone', 'acceptingLeads'];

exports.updateMe = h(async (req, res) => {
  const t = req.therapist;
  for (const k of EDITABLE) if (req.body[k] !== undefined) t[k] = req.body[k];

  if (req.body.slug && req.body.slug !== t.slug) {
    const slug = String(req.body.slug).toLowerCase();
    if (!isValidSlug(slug)) return res.status(400).json({ message: 'Link must be 3-40 characters: letters, numbers and hyphens' });
    if (!(await isSlugAvailable(slug, t._id))) return res.status(409).json({ message: 'That link is already taken' });
    t.slug = slug;
  }
  await t.save();
  res.json({ therapist: t.toPublic() });
});

exports.uploadPhoto = h(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No image uploaded' });
  const base = `${req.protocol}://${req.get('host')}`;
  req.therapist.photoUrl = `${base}/uploads/${req.file.filename}`;
  await req.therapist.save();
  res.json({ photoUrl: req.therapist.photoUrl });
});

exports.entitlements = h(async (req, res) => {
  res.json(await entitlementService.getSummary(req.therapist._id));
});

exports.listTiers = h(async (_req, res) => {
  res.json({ tiers: await SubscriptionTierConfig.find().sort({ rank: 1 }) });
});

// Demo upgrade: a real build would charge a subscription via Razorpay first.
exports.changeTier = h(async (req, res) => {
  const tier = await SubscriptionTierConfig.findOne({ name: String(req.body.tier || '').toLowerCase() });
  if (!tier) return res.status(404).json({ message: 'Unknown tier' });
  req.therapist.tier = tier.name;
  await req.therapist.save();
  res.json(await entitlementService.getSummary(req.therapist._id));
});
