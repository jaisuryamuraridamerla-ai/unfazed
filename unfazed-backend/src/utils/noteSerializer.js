// Private vs shared separation lives HERE, at the API layer.
// Every client-facing route must build its note payload through these helpers.
// The UI never gets a chance to "hide" a private note because it never receives one.

const CLIENT_VISIBLE_FIELDS = ['_id', 'title', 'content', 'format', 'fields', 'createdAt', 'updatedAt'];

function toClientNote(note) {
  const obj = typeof note.toObject === 'function' ? note.toObject() : note;
  if (obj.type !== 'shared') return null; // defence in depth
  const out = {};
  for (const k of CLIENT_VISIBLE_FIELDS) out[k] = obj[k];
  return out;
}

// Returns only shared notes, whitelisted fields only (no therapist_id, no type, no session link)
function serializeNotesForClient(notes) {
  return notes.map(toClientNote).filter(Boolean);
}

async function getSharedNotesForClient(clientId, therapistId) {
  const SessionNote = require('../models/SessionNote');
  const notes = await SessionNote.find({ client_id: clientId, therapist_id: therapistId })
    .sharedOnly()
    .sort({ createdAt: -1 });
  return serializeNotesForClient(notes);
}

module.exports = { toClientNote, serializeNotesForClient, getSharedNotesForClient };
