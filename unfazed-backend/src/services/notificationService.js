/**
 * NOTIFICATION SERVICE - event driven.
 * Domain code only calls notificationService.emit('booking.confirmed', {...}).
 * Handlers decide the message + channels. Email goes out through Nodemailer when
 * SMTP is configured (otherwise it is logged). WhatsApp is a STUB: messages are
 * written to NotificationLog with status "queued" - swap sendWhatsApp() for the
 * real Business API once access is approved; nothing else changes.
 */
const EventEmitter = require('events');
const nodemailer = require('nodemailer');
const NotificationLog = require('../models/NotificationLog');
const { formatInZone } = require('../utils/time');

const bus = new EventEmitter();
let transporter = null;
let initialised = false;

const when = (session, tz) => formatInZone(new Date(session.start), tz || 'Asia/Kolkata');

// event -> function(payload) returning [{ to: 'client'|'therapist', subject, body, channels }]
const templates = {
  'booking.confirmed': ({ session, client, therapist }) => [
    {
      to: 'client',
      channels: ['email', 'whatsapp'],
      subject: `Session confirmed with ${therapist.name}`,
      body: `Hi ${client.name}, your session with ${therapist.name} is confirmed for ${when(session, client.timezone)}.`,
    },
    {
      to: 'therapist',
      channels: ['email'],
      subject: `New booking from ${client.name}`,
      body: `${client.name} booked ${when(session, therapist.timezone)}.`,
    },
  ],
  'payment.received': ({ payment, client, therapist }) => [
    {
      to: 'client',
      channels: ['email'],
      subject: `Payment received - Rs ${payment.amount}`,
      body: `Thanks ${client.name}! We received Rs ${payment.amount} for ${payment.description || 'your session'}. Invoice ${payment.invoice_number} is available in your portal.`,
    },
    {
      to: 'therapist',
      channels: ['email'],
      subject: `Payment received from ${client.name}`,
      body: `Rs ${payment.amount} received (net Rs ${payment.net_amount}).`,
    },
  ],
  'session.reminder': ({ session, client, therapist }) => [
    {
      to: 'client',
      channels: ['email', 'whatsapp'],
      subject: 'Reminder: your session is tomorrow',
      body: `Hi ${client.name}, a reminder of your session with ${therapist.name} on ${when(session, client.timezone)}.`,
    },
  ],
  'session.followup': ({ client, therapist }) => [
    {
      to: 'client',
      channels: ['email', 'whatsapp'],
      subject: `How was your session with ${therapist.name}?`,
      body: `Hi ${client.name}, thank you for today's session. Check your portal for any notes shared by ${therapist.name}, and book your next session when you are ready.`,
    },
  ],
  'session.cancelled': ({ session, client, therapist }) => [
    {
      to: 'therapist',
      channels: ['email'],
      subject: `${client.name} cancelled a session`,
      body: `The session on ${when(session, therapist.timezone)} was cancelled and the slot is open again.`,
    },
  ],
  'waitlist.slot_free': ({ client, therapist, date }) => [
    {
      to: 'client',
      channels: ['email', 'whatsapp'],
      subject: `A slot opened up with ${therapist.name}`,
      body: `Hi ${client.name}, a slot has opened on ${date}. Book quickly before it is taken.`,
    },
  ],
  'lead.received': ({ lead, therapist }) => [
    {
      to: 'therapist',
      channels: ['email'],
      subject: `New enquiry from ${lead.name}`,
      body: `${lead.name} (${lead.email}) wrote: ${lead.message || 'No message'}`,
    },
  ],
};

function getTransporter() {
  if (transporter !== null) return transporter;
  if (!process.env.SMTP_HOST) {
    transporter = false;
    return transporter;
  }
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

async function sendEmail({ to, subject, body }) {
  const t = getTransporter();
  if (!t) {
    console.log(`[email:logged] to=${to} | ${subject}\n  ${body}`);
    return 'logged';
  }
  await t.sendMail({ from: process.env.MAIL_FROM, to, subject, text: body });
  return 'sent';
}

// STUB - queue only. Replace with the WhatsApp Business API call later.
async function sendWhatsApp({ to, body }) {
  console.log(`[whatsapp:queued] to=${to} | ${body}`);
  return 'queued';
}

async function deliver({ channel, to, subject, body, therapist_id, client_id, event }) {
  const log = { event, channel, to, subject, body, therapist_id, client_id };
  try {
    if (channel === 'email') log.status = await sendEmail({ to, subject, body });
    else if (channel === 'whatsapp') log.status = await sendWhatsApp({ to, body });
    else log.status = 'logged';
  } catch (err) {
    log.status = 'failed';
    log.error = err.message;
  }
  try {
    await NotificationLog.create(log);
  } catch (e) {
    console.error('Could not write notification log', e.message);
  }
}

async function handle(event, payload) {
  const build = templates[event];
  if (!build) return;
  const { client, therapist } = payload;
  const messages = build(payload);
  for (const m of messages) {
    const recipient = m.to === 'client' ? client : therapist;
    if (!recipient) continue;
    for (const channel of m.channels) {
      const address = channel === 'email' ? recipient.email : recipient.phone || recipient.email;
      await deliver({
        channel,
        to: address,
        subject: m.subject,
        body: m.body,
        therapist_id: therapist && therapist._id,
        client_id: client && client._id,
        event,
      });
    }
  }
}

function init() {
  if (initialised) return;
  initialised = true;
  Object.keys(templates).forEach((event) => {
    bus.on(event, (payload) => {
      handle(event, payload).catch((e) => console.error(`Notification handler failed for ${event}:`, e.message));
    });
  });
}

// Fire-and-forget: a failed notification must never fail a booking or payment.
function emit(event, payload) {
  bus.emit(event, payload);
}

module.exports = { init, emit, templates, bus };
