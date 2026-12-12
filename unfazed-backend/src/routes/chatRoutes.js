const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/entitlementMiddleware');
const c = require('../controllers/chatController');

// Chat is a gated feature: every route goes through the Entitlement Service.
router.get('/threads', protect('therapist'), requireFeature('chat'), c.threads);
router.get('/client/:clientId', protect('therapist'), requireFeature('chat'), c.therapistMessages);
router.get('/portal/messages', protect('client'), requireFeature('chat'), c.clientMessages);

module.exports = router;
