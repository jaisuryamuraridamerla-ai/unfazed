const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/analyticsController');

router.get('/overview', protect('therapist'), c.overview);

module.exports = router;
