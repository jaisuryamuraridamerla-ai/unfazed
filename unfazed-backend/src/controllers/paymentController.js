const Payment = require('../models/Payment');
const Session = require('../models/Session');
const Package = require('../models/Package');
const ClientPackage = require('../models/ClientPackage');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const h = require('../utils/asyncHandler');
const entitlementService = require('../services/entitlementService');
const paymentService = require('../services/paymentService');
const { generateInvoicePdf } = require('../services/invoiceService');

// ---------- Checkout (client) ----------

exports.config = h(async (_req, res) => {
  res.json({ mock: paymentService.isMockMode(), keyId: process.env.RAZORPAY_KEY_ID || null });
});

function orderResponse(payment) {
  return {
    paymentId: payment._id,
    orderId: payment.gateway_order_id,
    amount: payment.amount,
    currency: payment.currency,
    description: payment.description,
    mock: payment.gateway === 'mock',
    keyId: process.env.RAZORPAY_KEY_ID || null,
  };
}

exports.createSessionOrder = h(async (req, res) => {
  const session = await Session.findOne({ _id: req.params.sessionId, client_id: req.client._id });
  if (!session) return res.status(404).json({ message: 'Session not found' });
  if (session.payment_status !== 'pending' || session.status !== 'booked') {
    return res.status(400).json({ message: 'This session does not need payment' });
  }
  // Reuse an open order so refreshing the page does not create duplicates
  let payment = await Payment.findOne({ session_id: session._id, status: 'created' });
  if (!payment) {
    payment = await paymentService.createPayment({
      therapistId: session.therapist_id,
      clientId: req.client._id,
      kind: 'session',
      sessionId: session._id,
      amount: session.price,
      description: session.serviceTitle,
    });
  }
  res.json(orderResponse(payment));
});

exports.createPackageOrder = h(async (req, res) => {
  const pkg = await Package.findOne({ _id: req.body.packageId, therapist_id: req.client.therapist_id, active: true });
  if (!pkg) return res.status(404).json({ message: 'Package not found' });
  await entitlementService.assertAccess(req.client.therapist_id, 'packages'); // gate: therapist must have packages enabled

  const cp = await ClientPackage.create({
    therapist_id: pkg.therapist_id,
    client_id: req.client._id,
    package_id: pkg._id,
    name: pkg.name,
    sessionsTotal: pkg.sessionCount,
    pricePerSession: pkg.pricePerSession,
    durationMin: pkg.durationMin,
    status: 'pending_payment',
  });
  const payment = await paymentService.createPayment({
    therapistId: pkg.therapist_id,
    clientId: req.client._id,
    kind: 'package',
    clientPackageId: cp._id,
    amount: pkg.sessionCount * pkg.pricePerSession,
    description: `${pkg.name} (${pkg.sessionCount} sessions)`,
  });
  res.json(orderResponse(payment));
});

// Client-side success callback (the browser tells us). Not trusted alone - the
// signature is verified, and the webhook below is the authoritative path.
exports.verify = h(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  const payment = await Payment.findOne({ gateway_order_id: orderId, client_id: req.client._id });
  if (!payment) return res.status(404).json({ message: 'Order not found' });
  if (!paymentService.verifyCheckoutSignature({ orderId, paymentId, signature })) {
    return res.status(400).json({ message: 'Payment signature mismatch' });
  }
  const confirmed = await paymentService.confirmPayment(payment._id, 'client_callback', paymentId);
  res.json({ payment: confirmed });
});

// Local demo only: pretend the gateway succeeded
exports.mockConfirm = h(async (req, res) => {
  if (!paymentService.isMockMode()) return res.status(403).json({ message: 'Mock payments are disabled when Razorpay keys are set' });
  const payment = await Payment.findOne({ _id: req.body.paymentId, client_id: req.client._id });
  if (!payment) return res.status(404).json({ message: 'Payment not found' });
  res.json({ payment: await paymentService.confirmPayment(payment._id, 'mock') });
});

// ---------- Webhook (Razorpay -> us). Public, authenticated by HMAC signature. ----------

exports.webhook = h(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  if (!paymentService.verifyWebhookSignature(req.rawBody || '', signature)) {
    return res.status(400).json({ message: 'Invalid webhook signature' });
  }
  const { event, payload } = req.body;
  const pay = payload && payload.payment && payload.payment.entity;
  const orderId = (pay && pay.order_id) || (payload && payload.order && payload.order.entity && payload.order.entity.id);

  if ((event === 'payment.captured' || event === 'order.paid') && orderId) {
    const payment = await Payment.findOne({ gateway_order_id: orderId });
    if (payment) await paymentService.confirmPayment(payment._id, 'webhook', pay && pay.id);
  } else if (event === 'payment.failed' && orderId) {
    await paymentService.markFailed(orderId);
  }
  res.json({ received: true }); // always 200 for valid signatures so Razorpay stops retrying
});

// ---------- Therapist: payments + invoices ----------

exports.list = h(async (req, res) => {
  const payments = await Payment.find({ therapist_id: req.therapist._id }).sort({ createdAt: -1 }).populate('client_id', 'name email');
  const paid = payments.filter((p) => p.status === 'paid');
  res.json({
    payments,
    totals: {
      gross: paid.reduce((s, p) => s + p.amount, 0),
      fees: paid.reduce((s, p) => s + p.platform_fee, 0),
      net: paid.reduce((s, p) => s + p.net_amount, 0),
    },
  });
});

exports.invoice = h(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment || payment.status !== 'paid') return res.status(404).json({ message: 'Invoice not available' });
  const owns =
    (req.therapist && String(payment.therapist_id) === String(req.therapist._id)) ||
    (req.client && String(payment.client_id) === String(req.client._id));
  if (!owns) return res.status(404).json({ message: 'Invoice not available' });

  await entitlementService.assertAccess(payment.therapist_id, 'invoices');
  const [therapist, client] = await Promise.all([Therapist.findById(payment.therapist_id), Client.findById(payment.client_id)]);
  const pdf = await generateInvoicePdf({ payment, therapist, client });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${payment.invoice_number}.pdf"`);
  res.send(pdf);
});

// ---------- Therapist: packages CRUD ----------

exports.listPackages = h(async (req, res) => {
  res.json({ packages: await Package.find({ therapist_id: req.therapist._id }).sort({ sessionCount: 1 }) });
});

exports.createPackage = h(async (req, res) => {
  await entitlementService.assertAccess(req.therapist._id, 'packages'); // flag + cap
  const { name, sessionCount, pricePerSession, validityDays, durationMin } = req.body;
  const pkg = await Package.create({ therapist_id: req.therapist._id, name, sessionCount, pricePerSession, validityDays, durationMin });
  res.status(201).json({ package: pkg });
});

exports.updatePackage = h(async (req, res) => {
  const pkg = await Package.findOne({ _id: req.params.id, therapist_id: req.therapist._id });
  if (!pkg) return res.status(404).json({ message: 'Package not found' });
  for (const k of ['name', 'pricePerSession', 'validityDays', 'durationMin', 'active']) if (req.body[k] !== undefined) pkg[k] = req.body[k];
  await pkg.save();
  res.json({ package: pkg });
});

exports.deletePackage = h(async (req, res) => {
  // Soft delete: already-sold packages keep working
  await Package.updateOne({ _id: req.params.id, therapist_id: req.therapist._id }, { active: false });
  res.json({ ok: true });
});
