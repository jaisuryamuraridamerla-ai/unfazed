const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    therapist_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Therapist', required: true, index: true },
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    kind: { type: String, enum: ['session', 'package'], required: true },
    session_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Session' },
    client_package_id: { type: mongoose.Schema.Types.ObjectId, ref: 'ClientPackage' },
    description: String,

    amount: { type: Number, required: true }, // INR (gross, incl. GST)
    currency: { type: String, default: 'INR' },
    platform_fee: { type: Number, default: 0 }, // computed from tier config at payment time
    net_amount: { type: Number, default: 0 }, // amount - platform_fee

    gateway: { type: String, enum: ['razorpay', 'mock'], default: 'razorpay' },
    gateway_order_id: { type: String, index: true },
    gateway_transaction_id: String, // razorpay payment id
    status: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created' },
    paidAt: Date,
    confirmedVia: { type: String, enum: ['client_callback', 'webhook', 'mock'] },

    invoice_number: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
