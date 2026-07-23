const cron = require('node-cron');
const { env } = require('../config/env');
const { logger } = require('../utils/logger');
const { processDailyRoi } = require('../services/roi.service');

function startDailyRoiJob() {
  if (!cron.validate(env.CRON_SCHEDULE)) {
    throw new Error(`Invalid CRON_SCHEDULE: ${env.CRON_SCHEDULE}`);
  }

  const task = cron.schedule(
    env.CRON_SCHEDULE,
    async () => {
      logger.info('Cron tick: starting daily ROI job');
      try {
        const stats = await processDailyRoi(new Date());
        logger.info('Cron tick: daily ROI job finished', stats);
      } catch (err) {
        logger.error('Cron tick: daily ROI job failed', { error: err.message });
      }
    },
    {
      scheduled: true,
      timezone: env.CRON_TIMEZONE,
    }
  );

  logger.info('Daily ROI cron registered', {
    schedule: env.CRON_SCHEDULE,
    timezone: env.CRON_TIMEZONE,
  });

  return task;
}

module.exports = { startDailyRoiJob };
