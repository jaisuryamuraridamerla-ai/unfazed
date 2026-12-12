const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/entitlementMiddleware');
const c = require('../controllers/schedulingController');

// public
router.get('/public/:slug/slots', c.publicSlots);

// therapist
router.get('/availability', protect('therapist'), c.getAvailability);
router.put('/availability', protect('therapist'), c.updateAvailability);
router.get('/sessions', protect('therapist'), c.listSessions);
router.patch('/sessions/:id/status', protect('therapist'), c.updateStatus);

// client
router.post('/book', protect('client'), c.book);
router.get('/my-sessions', protect('client'), c.mySessions);
router.post('/sessions/:id/cancel', protect('client'), c.cancelMine);
router.post('/waitlist', protect('client'), requireFeature('waitlist'), c.joinWaitlist);
router.get('/waitlist', protect('client'), c.myWaitlist);

module.exports = router;
