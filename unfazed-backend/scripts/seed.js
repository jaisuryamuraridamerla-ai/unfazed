// npm run seed  -> wipes the DB and inserts realistic demo data.
// Logins after seeding:
//   therapist (Premium): meera@unfazed.test / password123   -> /dr-meera-sharma
//   therapist (Free):    arjun@unfazed.test / password123   -> /arjun-rao
//   client:              riya@example.com   / password123   (therapist slug dr-meera-sharma)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const defaultTiers = require('../src/config/defaultTiers');
const { zonedToUtc, utcToLocalDate, addDays } = require('../src/utils/time');

const Therapist = require('../src/models/Therapist');
const Client = require('../src/models/Client');
const Availability = require('../src/models/Availability');
const Session = require('../src/models/Session');
const SessionNote = require('../src/models/SessionNote');
const Payment = require('../src/models/Payment');
const Package = require('../src/models/Package');
const ClientPackage = require('../src/models/ClientPackage');
const SubscriptionTierConfig = require('../src/models/SubscriptionTierConfig');
const Lead = require('../src/models/Lead');
const Message = require('../src/models/Message');
const NotificationLog = require('../src/models/NotificationLog');
const Waitlist = require('../src/models/Waitlist');

const TZ = 'Asia/Kolkata';
const weekdays = (windows) => [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, windows }));
const CONSENT = { version: 'v1', text: 'Seed consent', agreed: true, agreedAt: new Date() };
const INTAKE = { presentingConcern: 'Work stress and trouble sleeping', goals: 'Feel calmer', previousTherapy: false, completedAt: new Date() };

async function run() {
  await connectDB();
  await Promise.all([
    Therapist, Client, Availability, Session, SessionNote, Payment, Package, ClientPackage,
    SubscriptionTierConfig, Lead, Message, NotificationLog, Waitlist,
  ].map((m) => m.deleteMany({})));

  await SubscriptionTierConfig.insertMany(defaultTiers);
  const hash = await bcrypt.hash('password123', 10);

  const meera = await Therapist.create({
    email: 'meera@unfazed.test', password_hash: hash, name: 'Dr. Meera Sharma', slug: 'dr-meera-sharma', tier: 'premium',
    title: 'Clinical Psychologist', city: 'Bengaluru',
    bio: 'I help adults work through anxiety, burnout and relationship stress using CBT and mindfulness-based approaches. 10+ years of practice.',
    specializations: ['Anxiety', 'Burnout', 'Relationships', 'CBT'], languages: ['English', 'Hindi', 'Telugu'],
    qualifications: ['M.Phil Clinical Psychology, NIMHANS', 'RCI Licensed'],
    services: [
      { title: 'Individual Therapy (60 min)', description: 'One-on-one online session', durationMin: 60, price: 1800 },
      { title: 'Intro Call (30 min)', description: 'A short chat to see if we are a fit', durationMin: 30, price: 0 },
    ],
  });
  const arjun = await Therapist.create({
    email: 'arjun@unfazed.test', password_hash: hash, name: 'Arjun Rao', slug: 'arjun-rao', tier: 'free',
    title: 'Counselling Psychologist', city: 'Hyderabad', bio: 'Supporting students and young professionals.',
    specializations: ['Student stress', 'Career'], languages: ['English', 'Telugu'],
    services: [{ title: 'Counselling Session', durationMin: 60, price: 1000 }],
  });

  for (const t of [meera, arjun]) {
    await Availability.create({
      therapist_id: t._id, timezone: TZ, weekly: weekdays([{ start: '10:00', end: '13:00' }, { start: '15:00', end: '19:00' }]),
      bufferMin: 10, sessionDurations: [30, 60], minNoticeHours: 2, bookingWindowDays: 30,
    });
  }

  const pkg = await Package.create({ therapist_id: meera._id, name: '6-Session Care Plan', sessionCount: 6, pricePerSession: 1600, validityDays: 120, durationMin: 60 });
  await Package.create({ therapist_id: meera._id, name: '3-Session Starter', sessionCount: 3, pricePerSession: 1700, validityDays: 60, durationMin: 60 });

  const names = ['Riya Kapoor', 'Karan Mehta', 'Sana Iqbal', 'Vikram Nair', 'Ananya Das', 'Rohit Verma', 'Priya Menon', 'Dev Malhotra'];
  const clients = [];
  for (let i = 0; i < names.length; i++) {
    const email = i === 0 ? 'riya@example.com' : `${names[i].split(' ')[0].toLowerCase()}@example.com`;
    clients.push(await Client.create({
      therapist_id: meera._id, name: names[i], email, phone: `98765432${10 + i}`, password_hash: hash, timezone: TZ,
      status: i === 7 ? 'paused' : 'active', tags: i % 2 ? ['anxiety'] : ['burnout'], intake: INTAKE, consents: [CONSENT],
    }));
  }
  const arjunClient = await Client.create({ therapist_id: arjun._id, name: 'Neha Reddy', email: 'neha@example.com', password_hash: hash, intake: INTAKE, consents: [CONSENT] });

  // ~14 weeks of history for the analytics charts
  const today = utcToLocalDate(new Date(), TZ);
  let invoiceNo = 1;
  for (let w = 14; w >= 1; w--) {
    for (let i = 0; i < 4; i++) {
      const client = clients[(w + i) % 7];
      const date = addDays(today, -(w * 7) + i);
      const start = zonedToUtc(date, i % 2 ? '16:00' : '11:00', TZ);
      const status = (w + i) % 9 === 0 ? 'no_show' : 'completed';
      const session = await Session.create({
        therapist_id: meera._id, client_id: client._id, serviceTitle: 'Individual Therapy (60 min)', start,
        end: new Date(start.getTime() + 3600000), durationMin: 60, price: 1800, status, payment_status: 'paid',
      });
      const fee = Math.round(1800 * 1.5) / 100;
      const payment = await Payment.create({
        therapist_id: meera._id, client_id: client._id, kind: 'session', session_id: session._id, description: 'Individual Therapy (60 min)',
        amount: 1800, platform_fee: fee, net_amount: 1800 - fee, gateway: 'mock', gateway_order_id: `seed_order_${invoiceNo}`,
        gateway_transaction_id: `seed_pay_${invoiceNo}`, status: 'paid', paidAt: start, confirmedVia: 'mock',
        invoice_number: `INV-SEED-${String(invoiceNo++).padStart(5, '0')}`,
      });
      session.payment_id = payment._id;
      await session.save();
    }
  }

  // upcoming booking + an active package for Riya
  const next = zonedToUtc(addDays(today, 2), '11:00', TZ);
  await Session.create({
    therapist_id: meera._id, client_id: clients[0]._id, serviceTitle: 'Individual Therapy (60 min)', start: next,
    end: new Date(next.getTime() + 3600000), durationMin: 60, price: 1800, status: 'booked', payment_status: 'paid',
  });
  await ClientPackage.create({
    therapist_id: meera._id, client_id: clients[0]._id, package_id: pkg._id, name: pkg.name, sessionsTotal: 6, sessionsUsed: 2,
    pricePerSession: 1600, durationMin: 60, status: 'active', purchasedAt: new Date(), expiresAt: new Date(Date.now() + 100 * 86400000),
  });

  await SessionNote.create([
    { therapist_id: meera._id, client_id: clients[0]._id, type: 'private', format: 'SOAP', title: 'Session 3 clinical note',
      fields: { subjective: 'Reports poor sleep, work deadlines.', objective: 'Restless, good eye contact.', assessment: 'Generalised anxiety features.', plan: 'Sleep hygiene, CBT thought record.' } },
    { therapist_id: meera._id, client_id: clients[0]._id, type: 'shared', format: 'freeform', title: 'Homework this week',
      content: '<p>Try the 4-7-8 breathing exercise before bed and fill in the thought record twice this week.</p>' },
  ]);

  await Message.create([
    { therapist_id: meera._id, client_id: clients[0]._id, senderRole: 'client', text: 'Hi Dr. Sharma, can we move Thursday by an hour?' },
    { therapist_id: meera._id, client_id: clients[0]._id, senderRole: 'therapist', text: 'Of course - book any slot that suits you from the portal.' },
  ]);
  await Lead.create({ therapist_id: meera._id, name: 'Aditi Joshi', email: 'aditi@example.com', message: 'Looking for help with exam anxiety.', source: 'profile_page' });
  void arjunClient;

  console.log('Seeded. Logins (password: password123):\n  meera@unfazed.test (Premium)\n  arjun@unfazed.test (Free)\n  client riya@example.com @ /dr-meera-sharma');
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
