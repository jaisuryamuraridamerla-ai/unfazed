const mongoose = require('mongoose');

// Every notification the system decides to send is recorded here. For channels
// we cannot use for real yet (WhatsApp Business API needs approval) the entry
// stays "queued" - a worker could pick these up once access is granted.
const notificationLogSchema = new mongoose.Schema(
  {
    event: { type: String, required: true }, // e.g. booking.confirmed
    channel: { type: String, enum: ['email', 'whatsapp', 'sms', 'in_app'], required: true },
    to: String,
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist' },
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client' },
    subject: String,
    body: String,
    status: { type: String, enum: ['queued', 'sent', 'logged', 'failed'], default: 'queued' },
    error: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('NotificationLog', notificationLogSchema);
