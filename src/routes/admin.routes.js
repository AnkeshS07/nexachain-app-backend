const express = require('express');
const rateLimit = require('express-rate-limit');
const adminController = require('../controllers/admin.controller');
const { requireAdminJobSecret, authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { runRoiSchema } = require('../validators/schemas');

const router = express.Router();

const adminJobLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many admin job requests', data: null },
});

// Ops / Postman / scripts — secret header only
router.post(
  '/run-roi',
  adminJobLimiter,
  requireAdminJobSecret,
  validate(runRoiSchema),
  adminController.runRoi
);

// Test Lab (assessment) — any logged-in user
router.get('/test/cron-info', authenticate, adminController.cronInfo);
router.post(
  '/test/run-roi',
  adminJobLimiter,
  authenticate,
  validate(runRoiSchema),
  adminController.runRoiTest
);

module.exports = router;
