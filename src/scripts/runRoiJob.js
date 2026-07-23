const { connectDB, disconnectDB } = require('../config/db');
const { processDailyRoi } = require('../services/roi.service');
const { logger } = require('../utils/logger');
const { startOfDay } = require('../utils/money');
const { env } = require('../config/env');

async function main() {
  const dateArg = process.argv[2];
  const force = process.argv.includes('--force');
  const target = dateArg ? new Date(dateArg) : new Date();

  await connectDB();
  logger.info('Manual ROI job starting', {
    date: startOfDay(target, env.CRON_TIMEZONE).toISOString(),
    force,
  });

  const stats = await processDailyRoi(target, { force });
  console.log(JSON.stringify({ success: true, data: stats }, null, 2));
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await disconnectDB();
  } catch (_) {
    /* ignore */
  }
  process.exit(1);
});
