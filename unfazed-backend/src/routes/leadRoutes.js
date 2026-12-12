const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/leadController');

router.post('/public/:slug', c.createForTherapist);
router.post('/directory', c.createDirectory);
router.get('/', protect('therapist'), c.list);
router.patch('/:id', protect('therapist'), c.updateStatus);

module.exports = router;
