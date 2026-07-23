const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { paginationSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate);
router.get('/history', validate(paginationSchema, 'query'), dashboardController.roiHistory);

module.exports = router;
