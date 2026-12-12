# Unfazed - practice management SaaS for therapists

MERN project (React + Vite + Tailwind, Node/Express, MongoDB, Socket.io, Razorpay).
Two sibling projects: `unfazed-backend/` (API) and `unfazed-frontend/` (React app).

## Run it locally

Prerequisites: Node 18+, a MongoDB Atlas free cluster (or local MongoDB).

```bash
# 1. backend
cd unfazed-backend
cp .env.example .env          # fill MONGO_URI and JWT_SECRET (Razorpay keys optional)
npm install
npm run seed                  # demo data (therapists, clients, 14 weeks of sessions/payments)
npm run dev                   # http://localhost:5000  (check /api/health)

# 2. frontend (new terminal)
cd unfazed-frontend
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173
```

Demo logins (password `password123`):

| Who | Login | Where |
|---|---|---|
| Therapist, Premium tier | meera@unfazed.test | /login, public page `/dr-meera-sharma` |
| Therapist, Free tier | arjun@unfazed.test | /login, public page `/arjun-rao` |
| Client of Dr. Meera | riya@example.com | `/dr-meera-sharma/login` |

Without Razorpay keys, payments run in **demo mode** (a "Pay (demo)" button confirms through the same server code path). Add test keys to `.env` for real Razorpay checkout.

`npm test` in the backend runs 13 unit tests (slots, timezones, entitlements, note privacy, GST) with no database.

## What is where (module by module)

| Module | Backend | Frontend |
|---|---|---|
| 1 Auth, profile, branded link | `authController`, `therapistController`, `utils/generateSlug.js`, `routes/ogRoutes.js` | `auth/*`, `client/ProfilePage`, `components/profile/*`, `utils/meta.js` |
| 2 Scheduling | `models/Availability`, `utils/slots.js`, `utils/time.js`, `schedulingController`, `Waitlist` | `AvailabilityEditor`, `CalendarView`, `SlotPicker`, `BookingPage` |
| 3 CRM + intake + consent | `Client` model, `clientController` | `Clients`, `ClientDetail`, `Onboarding` |
| 4 Payments | `paymentService`, `paymentController`, `invoiceService`, `Package`, `ClientPackage` | `CheckoutForm`, `Payment`, `Payments`, `InvoiceView` |
| 5 Clinical notes | `SessionNote`, `noteController`, `utils/noteSerializer.js` | `NoteEditor` (TipTap), `SoapTemplate`, `Notes` |
| 6 Chat + notifications | `sockets/chatSocket.js`, `notificationService`, `schedulerService` | `ChatWindow`, `MessageBubble`, `Messages` |
| 7 Tiers, entitlements, analytics | `SubscriptionTierConfig`, `entitlementService`, `analyticsController` | `useEntitlement`, `UpgradeModal`, `Plan`, `Analytics` |

## Things your reviewer will ask about (and the answers)

**Why is entitlement centralized?** Every gate calls `entitlementService.canAccess(therapistId, featureKey)` (via `assertAccess` or the `requireFeature` middleware). No route compares a tier string. Caps, flags and prices live in the `SubscriptionTierConfig` collection, so changing a limit is a database edit, not a deploy. The frontend never knows tier names either: `useEntitlement().can('chat')` reads a map the server computed. Gated features: active-client cap, note templates (SOAP/DAP), analytics depth, chat, packages, waitlist, leads. The pure `evaluate()` function is unit-tested.

**How are private notes protected?** At the API layer. The only client-facing note path goes through `getSharedNotesForClient`, which queries `type: 'shared'` and whitelists fields. Therapist note routes use `protect('therapist')`, so a client token gets 403. See the test "private notes can never reach a client-facing serializer".

**How is double-booking prevented?** Twice: the booking handler re-validates the slot against live data, and a MongoDB partial unique index on `(therapist_id, start)` where `occupiesSlot` is true rejects racing inserts (the loser gets 409 `SLOT_TAKEN`). Unpaid bookings hold the slot for `BOOKING_HOLD_MINUTES`, then the scheduler releases it.

**Why a webhook as well as the client callback?** The browser can close before the callback fires. `confirmPayment()` is idempotent (atomic `findOneAndUpdate` on `status != paid`), so callback and webhook can both arrive in any order. The webhook verifies the HMAC signature over the raw body.

**Timezones:** everything is stored in UTC; availability is stored as the therapist's wall-clock hours and converted with Intl (`utils/time.js`); the client sees slots in their own timezone.

## Configure the Razorpay webhook

In the Razorpay dashboard (test mode): Settings, Webhooks, URL `https://<your-api>/api/payments/webhook`, events `payment.captured`, `order.paid`, `payment.failed`, and put the secret in `RAZORPAY_WEBHOOK_SECRET`. For local testing expose port 5000 with a tunnel (e.g. ngrok).

## Deploy (do Module 1 early, as the brief says)

- Database: MongoDB Atlas (allow your host's IPs).
- Backend: Render or Railway. Start command `npm start`; set the `.env` variables; set `CLIENT_URL` to the frontend URL.
- Frontend: Vercel. Set `VITE_API_BASE_URL=https://<api>/api`. Add a rewrite of all paths to `/index.html` (SPA routing), e.g. `vercel.json`: `{"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}`.

## Known limits (be upfront about these)

- WhatsApp is a stub: messages are written to `NotificationLog` as `queued`. Email uses Nodemailer if `SMTP_*` is set, otherwise it logs to the console.
- Plan upgrades are instant (demo); a real build would charge a subscription first.
- Profile photos go to local `uploads/`; for S3 only the multer storage in `routes/therapistRoutes.js` changes.
- Refunds, the dynamic form builder (Module 3 stretch) and read-receipt polish beyond "Seen" are not built.
- Unpaid-session hold expiry runs in-process every minute; use a real job queue at scale.
