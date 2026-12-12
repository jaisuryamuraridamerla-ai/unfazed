const mongoose = require('mongoose');

// An enquiry from a prospective client. Either sent straight from a therapist's
// branded page, or a general enquiry that leadDistributionService routes.
const leadSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    message: { type: String, default: '' },
    concern: { type: String, default: '' }, // used to match a specialization
    language: { type: String, default: '' },
    source: { type: String, enum: ['profile_page', 'directory'], default: 'profile_page' },
    status: { type: String, enum: ['new', 'contacted', 'converted', 'closed', 'unassigned'], default: 'new' },
    assignedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Lead', leadSchema);
