const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/paymentController');

router.get('/config', c.config);
router.post('/webhook', c.webhook); // public, HMAC-verified (raw body captured in app.js)

// client checkout
router.post('/session/:sessionId/order', protect('client'), c.createSessionOrder);
router.post('/package/order', protect('client'), c.createPackageOrder);
router.post('/verify', protect('client'), c.verify);
router.post('/mock/confirm', protect('client'), c.mockConfirm);

// therapist
router.get('/', protect('therapist'), c.list);
router.get('/packages', protect('therapist'), c.listPackages);
router.post('/packages', protect('therapist'), c.createPackage);
router.put('/packages/:id', protect('therapist'), c.updatePackage);
router.delete('/packages/:id', protect('therapist'), c.deletePackage);

// invoice PDF: therapist or the client who paid
router.get('/:id/invoice', protect('therapist', 'client'), c.invoice);

module.exports = router;
