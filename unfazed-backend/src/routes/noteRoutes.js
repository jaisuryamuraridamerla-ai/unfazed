const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/noteController');

// The ONLY client-facing note route. It returns shared notes and nothing else.
router.get('/portal', protect('client'), c.portalList);

// Everything below is therapist-only. Clients get 403 from protect('therapist').
router.get('/client/:clientId', protect('therapist'), c.listForClient);
router.post('/', protect('therapist'), c.create);
router.put('/:id', protect('therapist'), c.update);
router.delete('/:id', protect('therapist'), c.remove);

module.exports = router;
