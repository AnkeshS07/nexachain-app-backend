const express = require('express');
const referralController = require('../controllers/referral.controller');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { paginationSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate);
router.get('/direct', referralController.direct);
router.get('/tree', referralController.tree);
router.get('/income', validate(paginationSchema, 'query'), referralController.income);

module.exports = router;
