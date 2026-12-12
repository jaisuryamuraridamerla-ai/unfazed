const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/therapistController');

// Profile photos: local disk here. The upload handler is the only thing that
// would change to move files to S3 (multer-s3).
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '..', '..', 'uploads'),
    filename: (_req, file, cb) => cb(null, `${crypto.randomBytes(12).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpe?g|webp)$/.test(file.mimetype)),
});

router.get('/tiers', c.listTiers);
router.get('/slug-available', c.slugAvailable);
router.get('/public/:slug', c.publicProfile);

router.put('/me', protect('therapist'), c.updateMe);
router.post('/me/photo', protect('therapist'), upload.single('photo'), c.uploadPhoto);
router.get('/me/entitlements', protect('therapist'), c.entitlements);
router.put('/me/tier', protect('therapist'), c.changeTier);

module.exports = router;
