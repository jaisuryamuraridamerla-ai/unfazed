const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/clientController');

// Client portal (declared first so "portal" is not read as an :id)
router.get('/portal/me', protect('client'), c.portalMe);
router.put('/portal/intake', protect('client'), c.submitIntake);
router.post('/portal/consent', protect('client'), c.recordConsent);
router.put('/portal/profile', protect('client'), c.updateProfile);

// Therapist CRM
router.get('/', protect('therapist'), c.list);
router.post('/', protect('therapist'), c.create);
router.get('/:id', protect('therapist'), c.getOne);
router.patch('/:id', protect('therapist'), c.update);

module.exports = router;
