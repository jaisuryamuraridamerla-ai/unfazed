const Lead = require('../models/Lead');
const Therapist = require('../models/Therapist');
const h = require('../utils/asyncHandler');
const notificationService = require('../services/notificationService');
const leadDistributionService = require('../services/leadDistributionService');

// Enquiry sent from one therapist's own branded page - always allowed
exports.createForTherapist = h(async (req, res) => {
  const therapist = await Therapist.findOne({ slug: req.params.slug.toLowerCase() });
  if (!therapist) return res.status(404).json({ message: 'Therapist not found' });
  const { name, email, phone, message } = req.body;
  if (!name || !email) return res.status(400).json({ message: 'Name and email required' });
  const lead = await Lead.create({ therapist_id: therapist._id, name, email, phone, message, source: 'profile_page' });
  notificationService.emit('lead.received', { lead, therapist });
  res.status(201).json({ ok: true });
});

// General enquiry: routed to the best-matching therapist whose plan includes lead distribution
exports.createDirectory = h(async (req, res) => {
  const { name, email, phone, message, concern, language } = req.body;
  if (!name || !email) return res.status(400).json({ message: 'Name and email required' });
  const lead = await Lead.create({ name, email, phone, message, concern, language, source: 'directory' });
  const therapist = await leadDistributionService.distribute(lead);
  if (therapist) notificationService.emit('lead.received', { lead, therapist });
  res.status(201).json({ ok: true, assigned: Boolean(therapist) });
});

exports.list = h(async (req, res) => {
  res.json({ leads: await Lead.find({ therapist_id: req.therapist._id }).sort({ createdAt: -1 }) });
});

exports.updateStatus = h(async (req, res) => {
  if (!['new', 'contacted', 'converted', 'closed'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid status' });
  const lead = await Lead.findOneAndUpdate({ _id: req.params.id, therapist_id: req.therapist._id }, { status: req.body.status }, { new: true });
  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  res.json({ lead });
});
