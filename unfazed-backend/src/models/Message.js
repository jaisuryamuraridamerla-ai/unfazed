const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true },
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    senderRole: { type: String, enum: ['therapist', 'client'], required: true },
    text: { type: String, required: true, maxlength: 4000 },
    readAt: Date,
  },
  { timestamps: true }
);

messageSchema.index({ therapist_id: 1, client_id: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
