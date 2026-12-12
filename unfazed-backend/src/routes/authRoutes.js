const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/authController');

const emailRule = body('email').isEmail().withMessage('Valid email required').normalizeEmail();
const passwordRule = body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters');

router.post('/register', [body('name').trim().notEmpty().withMessage('Name required'), emailRule, passwordRule], validate, c.registerTherapist);
router.post('/login', [emailRule, body('password').notEmpty()], validate, c.loginTherapist);
router.get('/me', protect('therapist'), c.meTherapist);

router.post(
  '/client/register',
  [body('therapistSlug').notEmpty(), body('name').trim().notEmpty().withMessage('Name required'), emailRule, passwordRule],
  validate,
  c.registerClient
);
router.post('/client/login', [body('therapistSlug').notEmpty(), emailRule, body('password').notEmpty()], validate, c.loginClient);

module.exports = router;
