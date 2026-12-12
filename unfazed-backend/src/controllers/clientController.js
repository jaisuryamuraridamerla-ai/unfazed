const bcrypt = require('bcryptjs');
const Client = require('../models/Client');
const Session = require('../models/Session');
const Payment = require('../models/Payment');
const SessionNote = require('../models/SessionNote');
const ClientPackage = require('../models/ClientPackage');
const h = require('../utils/asyncHandler');
const entitlementService = require('../services/entitlementService');
const { getSharedNotesForClient } = require('../utils/noteSerializer');
const { clientSummary } = require('./authController');

const CONSENT_VERSION = 'v1';
const CONSENT_TEXT =
  'I consent to receive therapy services, understand that sessions are confidential within the limits of the law, ' +
  'and agree to the cancellation policy and the processing of my personal data for the purpose of my care.';

// ---------- Therapist side ----------

exports.list = h(async (req, res) => {
  const { search, status, tag, sort = 'name', order = 'asc' } = req.query;
  const q = { therapist_id: req.therapist._id };
  if (status) q.status = status;
  if (tag) q.tags = tag;
  if (search) {
    const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    q.$or = [{ name: rx }, { email: rx }];
  }
  const sortable = { name: 'name', lastSession: 'lastSessionAt', status: 'status', joined: 'createdAt' };
  const clients = await Client.find(q).sort({ [sortable[sort] || 'name']: order === 'desc' ? -1 : 1 });
  res.json({ clients });
});

exports.create = h(async (req, res) => {
  await entitlementService.assertAccess(req.therapist._id, 'activeClients'); // cap check
  const { name, email, phone, tags } = req.body;
  if (!name || !email) return res.status(400).json({ message: 'Name and email required' });
  const client = await Client.create({ therapist_id: req.therapist._id, name, email, phone, tags, status: 'active' });
  res.status(201).json({ client });
});

exports.getOne = h(async (req, res) => {
  const client = await Client.findOne({ _id: req.params.id, therapist_id: req.therapist._id });
  if (!client) return res.status(404).json({ message: 'Client not found' });
  const [sessions, payments, notes, packages] = await Promise.all([
    Session.find({ client_id: client._id }).sort({ start: -1 }),
    Payment.find({ client_id: client._id }).sort({ createdAt: -1 }),
    SessionNote.find({ client_id: client._id, therapist_id: req.therapist._id }).sort({ createdAt: -1 }), // therapist sees both types
    ClientPackage.find({ client_id: client._id }).sort({ createdAt: -1 }),
  ]);
  res.json({ client, sessions, payments, notes, packages });
});

exports.update = h(async (req, res) => {
  const client = await Client.findOne({ _id: req.params.id, therapist_id: req.therapist._id });
  if (!client) return res.status(404).json({ message: 'Client not found' });
  // Re-activating a client counts against the cap
  if (req.body.status === 'active' && client.status !== 'active') {
    await entitlementService.assertAccess(req.therapist._id, 'activeClients');
  }
  for (const k of ['name', 'phone', 'status', 'tags']) if (req.body[k] !== undefined) client[k] = req.body[k];
  await client.save();
  res.json({ client });
});

// ---------- Client portal side ----------

exports.portalMe = h(async (req, res) => {
  const client = req.client;
  const [sessions, payments, packages, notes] = await Promise.all([
    Session.find({ client_id: client._id }).sort({ start: -1 }),
    Payment.find({ client_id: client._id, status: 'paid' }).sort({ createdAt: -1 }),
    ClientPackage.find({ client_id: client._id, status: { $in: ['active', 'exhausted', 'expired'] } }),
    getSharedNotesForClient(client._id, client.therapist_id), // shared notes ONLY
  ]);
  res.json({
    client: { ...clientSummary(client), intake: client.intake || null, consentText: CONSENT_TEXT },
    sessions,
    payments,
    packages,
    notes,
  });
});

exports.submitIntake = h(async (req, res) => {
  const allowed = [
    'dateOfBirth', 'gender', 'occupation', 'city', 'emergencyContactName', 'emergencyContactPhone',
    'presentingConcern', 'concernDuration', 'goals', 'previousTherapy', 'medicalHistory', 'medications', 'customAnswers',
  ];
  const intake = {};
  for (const k of allowed) if (req.body[k] !== undefined) intake[k] = req.body[k];
  if (!intake.presentingConcern) return res.status(400).json({ message: 'Please describe what brings you to therapy' });
  intake.completedAt = new Date();
  req.client.intake = intake;
  await req.client.save();
  res.json({ client: clientSummary(req.client) });
});

// Append-only audit record: who agreed to what wording, when, from where
exports.recordConsent = h(async (req, res) => {
  if (req.body.agreed !== true) return res.status(400).json({ message: 'You must tick the consent box to continue' });
  req.client.consents.push({
    version: CONSENT_VERSION,
    text: CONSENT_TEXT,
    agreed: true,
    agreedAt: new Date(),
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  await req.client.save();
  res.json({ client: clientSummary(req.client) });
});

exports.updateProfile = h(async (req, res) => {
  for (const k of ['name', 'phone', 'timezone']) if (req.body[k]) req.client[k] = req.body[k];
  if (req.body.password && req.body.password.length >= 8) req.client.password_hash = await bcrypt.hash(req.body.password, 10);
  await req.client.save();
  res.json({ client: clientSummary(req.client) });
});
