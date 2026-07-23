const { processDailyRoi } = require('../services/roi.service');
const { success } = require('../utils/apiResponse');
const { startOfDay } = require('../utils/money');
const { env } = require('../config/env');
const { logger } = require('../utils/logger');
const { asyncHandler } = require('../utils/asyncHandler');

const runRoi = asyncHandler(async (req, res) => {
  const target = req.body.date
    ? startOfDay(new Date(req.body.date), env.CRON_TIMEZONE)
    : new Date();
  const stats = await processDailyRoi(target, { force: Boolean(req.body.force) });
  return success(res, { message: 'ROI job executed', data: stats });
});

const cronInfo = asyncHandler(async (req, res) => {
  return success(res, {
    message: 'Cron schedule info',
    data: {
      schedule: env.CRON_SCHEDULE,
      timezone: env.CRON_TIMEZONE,
      description: 'Automatic daily ROI at 12:00 AM (midnight) in the configured timezone',
      automatic: true,
      manualTestAllowed: true,
      note: 'Test Lab is open to any logged-in user for this assessment. Production ROI relies on the automatic cron.',
    },
  });
});

const runRoiTest = asyncHandler(async (req, res) => {
  logger.info('Manual ROI test triggered from UI', {
    userId: String(req.user._id),
    email: req.user.email,
  });

  const target = req.body.date
    ? startOfDay(new Date(req.body.date), env.CRON_TIMEZONE)
    : new Date();

  const stats = await processDailyRoi(target, { force: Boolean(req.body.force) });

  return success(res, {
    message: 'Test ROI job executed (manual). Automatic cron still runs at midnight.',
    data: {
      ...stats,
      triggeredBy: 'test-lab',
      automaticCron: {
        schedule: env.CRON_SCHEDULE,
        timezone: env.CRON_TIMEZONE,
      },
    },
  });
});

module.exports = { runRoi, cronInfo, runRoiTest };
