const mongoose = require('mongoose');

const NOTE_TYPES = ['private', 'shared'];
const NOTE_FORMATS = ['freeform', 'SOAP', 'DAP'];

const sessionNoteSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, index: true },
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    session_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Session' },
    // private = therapist's clinical notes, NEVER sent to the client.
    // shared  = homework / summaries the client can read in their portal.
    type: { type: String, enum: NOTE_TYPES, required: true, default: 'private' },
    format: { type: String, enum: NOTE_FORMATS, default: 'freeform' },
    title: { type: String, default: '' },
    content: { type: String, default: '' }, // rich-text HTML from TipTap (freeform)
    // Structured templates: SOAP = subjective/objective/assessment/plan,
    // DAP = data/assessment/plan
    fields: {
      subjective: String,
      objective: String,
      data: String,
      assessment: String,
      plan: String,
    },
  },
  { timestamps: true }
);

// Query helper so client-facing code reads: SessionNote.find(...).sharedOnly()
sessionNoteSchema.query.sharedOnly = function sharedOnly() {
  return this.where({ type: 'shared' });
};

sessionNoteSchema.statics.NOTE_TYPES = NOTE_TYPES;
sessionNoteSchema.statics.NOTE_FORMATS = NOTE_FORMATS;

module.exports = mongoose.model('SessionNote', sessionNoteSchema);
