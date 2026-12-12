const SessionNote = require('../models/SessionNote');
const Client = require('../models/Client');
const Session = require('../models/Session');
const h = require('../utils/asyncHandler');
const entitlementService = require('../services/entitlementService');
const { getSharedNotesForClient } = require('../utils/noteSerializer');

const WRITABLE = ['type', 'format', 'title', 'content', 'fields', 'session_id'];

async function assertOwnsClient(therapistId, clientId) {
  return Client.exists({ _id: clientId, therapist_id: therapistId });
}

// Therapist: all notes for a client (private + shared)
exports.listForClient = h(async (req, res) => {
  if (!(await assertOwnsClient(req.therapist._id, req.params.clientId))) return res.status(404).json({ message: 'Client not found' });
  const notes = await SessionNote.find({ therapist_id: req.therapist._id, client_id: req.params.clientId }).sort({ createdAt: -1 });
  res.json({ notes });
});

exports.create = h(async (req, res) => {
  const { clientId, type = 'private', format = 'freeform' } = req.body;
  if (!(await assertOwnsClient(req.therapist._id, clientId))) return res.status(404).json({ message: 'Client not found' });
  if (!SessionNote.NOTE_TYPES.includes(type)) return res.status(400).json({ message: 'Note type must be private or shared' });
  if (!SessionNote.NOTE_FORMATS.includes(format)) return res.status(400).json({ message: 'Unknown note format' });

  // Gate: which templates the plan allows comes from the Entitlement Service
  await entitlementService.assertAccess(req.therapist._id, `noteTemplate:${format}`);

  if (req.body.session_id && !(await Session.exists({ _id: req.body.session_id, therapist_id: req.therapist._id }))) {
    return res.status(400).json({ message: 'Session not found' });
  }
  const data = {};
  for (const k of WRITABLE) if (req.body[k] !== undefined) data[k] = req.body[k];
  const note = await SessionNote.create({ ...data, type, format, therapist_id: req.therapist._id, client_id: clientId });
  res.status(201).json({ note });
});

exports.update = h(async (req, res) => {
  const note = await SessionNote.findOne({ _id: req.params.id, therapist_id: req.therapist._id });
  if (!note) return res.status(404).json({ message: 'Note not found' });
  if (req.body.format && req.body.format !== note.format) {
    await entitlementService.assertAccess(req.therapist._id, `noteTemplate:${req.body.format}`);
  }
  for (const k of ['type', 'format', 'title', 'content', 'fields']) if (req.body[k] !== undefined) note[k] = req.body[k];
  await note.save();
  res.json({ note });
});

exports.remove = h(async (req, res) => {
  await SessionNote.deleteOne({ _id: req.params.id, therapist_id: req.therapist._id });
  res.json({ ok: true });
});

// Client portal: SHARED notes only, via the serializer (see utils/noteSerializer.js)
exports.portalList = h(async (req, res) => {
  res.json({ notes: await getSharedNotesForClient(req.client._id, req.client.therapist_id) });
});
