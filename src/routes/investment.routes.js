const express = require('express');
const investmentController = require('../controllers/investment.controller');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createInvestmentSchema, paginationSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate);
router.post('/', validate(createInvestmentSchema), investmentController.create);
router.get('/', validate(paginationSchema, 'query'), investmentController.list);

module.exports = router;
