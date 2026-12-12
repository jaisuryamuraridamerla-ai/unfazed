/**
 * PAYMENT SERVICE - the only place that talks to Razorpay.
 * Without Razorpay keys it runs in MOCK mode (same flow, no real gateway),
 * so the whole app can be demoed locally.
 */
const crypto = require('crypto');
const { getRazorpay, isMockMode } = require('../config/razorpay');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const Package = require('../models/Package');
const ClientPackage = require('../models/ClientPackage');
const Client = require('../models/Client');
const Therapist = require('../models/Therapist');
const entitlementService = require('./entitlementService');
const notificationService = require('./notificationService');
const { nextInvoiceNumber } = require('./invoiceService');

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

// Fee comes from the tier config (percentage), never from a constant.
async function computeFees(therapistId, amount) {
  const pct = await entitlementService.getPlatformFeePercent(therapistId);
  const platform_fee = Math.round(amount * pct) / 100;
  return { platform_fee, net_amount: Math.round((amount - platform_fee) * 100) / 100 };
}

// Create the Payment row + a gateway order. amount is in rupees.
async function createPayment({ therapistId, clientId, kind, sessionId, clientPackageId, amount, description }) {
  const fees = await computeFees(therapistId, amount);
  const payment = await Payment.create({
    therapist_id: therapistId,
    client_id: clientId,
    kind,
    session_id: sessionId,
    client_package_id: clientPackageId,
    description,
    amount,
    ...fees,
    gateway: isMockMode() ? 'mock' : 'razorpay',
    status: 'created',
  });

  if (isMockMode()) {
    payment.gateway_order_id = `mock_order_${payment._id}`;
  } else {
    const order = await getRazorpay().orders.create({
      amount: Math.round(amount * 100), // paise
      currency: 'INR',
      receipt: String(payment._id),
      notes: { paymentId: String(payment._id), kind },
    });
    payment.gateway_order_id = order.id;
  }
  await payment.save();
  return payment;
}

function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  return safeEqual(hmac(process.env.RAZORPAY_KEY_SECRET || '', `${orderId}|${paymentId}`), signature);
}

function verifyWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  return safeEqual(hmac(secret, rawBody), signature);
}

/**
 * Idempotent: the client callback AND the webhook both call this, in any order,
 * possibly twice. Only the first call changes anything.
 */
async function confirmPayment(paymentId, via, gatewayPaymentId) {
  const payment = await Payment.findOneAndUpdate(
    { _id: paymentId, status: { $ne: 'paid' } },
    { status: 'paid', paidAt: new Date(), confirmedVia: via, gateway_transaction_id: gatewayPaymentId || `mock_pay_${paymentId}` },
    { new: true }
  );
  if (!payment) return Payment.findById(paymentId); // already confirmed earlier

  payment.invoice_number = await nextInvoiceNumber();
  await payment.save();

  const [client, therapist] = await Promise.all([Client.findById(payment.client_id), Therapist.findById(payment.therapist_id)]);

  if (payment.kind === 'session') {
    const session = await Session.findById(payment.session_id);
    if (session) {
      if (session.status === 'cancelled') {
        // Hold expired before the money arrived. Try to take the slot back.
        try {
          session.status = 'booked';
          session.occupiesSlot = true;
          await session.save();
        } catch (e) {
          console.warn(`Payment ${payment._id} paid but slot was re-booked: REFUND NEEDED`);
          session.status = 'cancelled';
          session.occupiesSlot = false;
        }
      }
      session.payment_status = 'paid';
      session.payment_id = payment._id;
      session.holdExpiresAt = undefined;
      await session.save();
      if (session.status === 'booked') notificationService.emit('booking.confirmed', { session, client, therapist });
    }
  } else if (payment.kind === 'package') {
    const cp = await ClientPackage.findById(payment.client_package_id);
    const pkg = cp && (await Package.findById(cp.package_id));
    if (cp) {
      cp.status = 'active';
      cp.purchasedAt = new Date();
      cp.expiresAt = new Date(Date.now() + ((pkg && pkg.validityDays) || 90) * 24 * 3600 * 1000);
      cp.payment_id = payment._id;
      await cp.save();
    }
  }
  notificationService.emit('payment.received', { payment, client, therapist });
  return payment;
}

async function markFailed(orderId) {
  await Payment.updateOne({ gateway_order_id: orderId, status: 'created' }, { status: 'failed' });
}

module.exports = { createPayment, confirmPayment, markFailed, verifyCheckoutSignature, verifyWebhookSignature, computeFees, isMockMode };
