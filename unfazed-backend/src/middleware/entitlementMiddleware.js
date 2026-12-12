const entitlementService = require('../services/entitlementService');

// Route-level gate. Usage: router.get('/x', protect('therapist'), requireFeature('chat'), handler)
// Works for therapist routes (req.therapist) and client routes (the client's therapist).
// It never looks at tier names - it only asks the Entitlement Service.
const requireFeature = (featureKey) => async (req, res, next) => {
  try {
    const therapistId = req.therapist ? req.therapist._id : req.client && req.client.therapist_id;
    if (!therapistId) return res.status(400).json({ message: 'No therapist context' });
    await entitlementService.assertAccess(therapistId, featureKey);
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { requireFeature };
