const bcrypt = require('bcryptjs');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const Availability = require('../models/Availability');
const h = require('../utils/asyncHandler');
const { generateUniqueSlug } = require('../utils/generateSlug');
const { signToken } = require('../middleware/authMiddleware');
const entitlementService = require('../services/entitlementService');

const DEFAULT_WEEKLY = [1, 2, 3, 4, 5].map((dayOfWeek) => ({
  dayOfWeek,
  windows: [
    { start: '10:00', end: '13:00' },
    { start: '15:00', end: '18:00' },
  ],
}));

exports.registerTherapist = h(async (req, res) => {
  const { name, email, password, slug, timezone } = req.body;
  if (await Therapist.exists({ email: email.toLowerCase() })) return res.status(409).json({ message: 'Email already registered' });

  const therapist = await Therapist.create({
    name,
    email,
    password_hash: await bcrypt.hash(password, 10),
    slug: await generateUniqueSlug(slug || name),
    timezone: timezone || 'Asia/Kolkata',
    services: [{ title: 'Individual Therapy Session', durationMin: 60, price: 1500, description: 'One-on-one session' }],
  });
  await Availability.create({ therapist_id: therapist._id, timezone: therapist.timezone, weekly: DEFAULT_WEEKLY });

  const token = signToken({ id: therapist._id, role: 'therapist' });
  res.status(201).json({ token, therapist: therapist.toPublic(), role: 'therapist' });
});

exports.loginTherapist = h(async (req, res) => {
  const { email, password } = req.body;
  const therapist = await Therapist.findOne({ email: email.toLowerCase() }).select('+password_hash');
  if (!therapist || !(await bcrypt.compare(password, therapist.password_hash))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  const token = signToken({ id: therapist._id, role: 'therapist' });
  res.json({ token, therapist: therapist.toPublic(), role: 'therapist' });
});

exports.meTherapist = h(async (req, res) => {
  res.json({ therapist: req.therapist.toPublic(), email: req.therapist.email, role: 'therapist' });
});

// ---- Client portal auth (scoped to one therapist) ----

exports.registerClient = h(async (req, res) => {
  const { therapistSlug, name, email, password, phone, timezone } = req.body;
  const therapist = await Therapist.findOne({ slug: therapistSlug });
  if (!therapist) return res.status(404).json({ message: 'Therapist not found' });
  if (await Client.exists({ therapist_id: therapist._id, email: email.toLowerCase() })) {
    return res.status(409).json({ message: 'You already have an account with this therapist. Please log in.' });
  }
  // Active-client cap comes from the Entitlement Service, not from a tier name
  const access = await entitlementService.canAccess(therapist._id, 'activeClients');
  if (!access.allowed) {
    return res.status(403).json({ message: `${therapist.name} is not accepting new clients right now.`, code: 'NOT_ACCEPTING' });
  }
  const client = await Client.create({
    therapist_id: therapist._id,
    name,
    email,
    phone,
    timezone: timezone || 'Asia/Kolkata',
    password_hash: await bcrypt.hash(password, 10),
    status: 'active',
  });
  const token = signToken({ id: client._id, role: 'client' });
  res.status(201).json({ token, client: clientSummary(client), role: 'client' });
});

exports.loginClient = h(async (req, res) => {
  const { therapistSlug, email, password } = req.body;
  const therapist = await Therapist.findOne({ slug: therapistSlug });
  if (!therapist) return res.status(404).json({ message: 'Therapist not found' });
  const client = await Client.findOne({ therapist_id: therapist._id, email: email.toLowerCase() }).select('+password_hash');
  if (!client || !client.password_hash || !(await bcrypt.compare(password, client.password_hash))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  const token = signToken({ id: client._id, role: 'client' });
  res.json({ token, client: clientSummary(client), role: 'client' });
});

function clientSummary(c) {
  return {
    id: c._id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    timezone: c.timezone,
    therapist_id: c.therapist_id,
    hasConsented: c.hasConsented,
    intakeComplete: c.intakeComplete,
  };
}
exports.clientSummary = clientSummary;
