const { createApp } = require('./src/app');
const { connectDB } = require('./src/config/db');
const { env } = require('./src/config/env');
const { logger } = require('./src/utils/logger');
const { startDailyRoiJob } = require('./src/jobs/dailyRoiJob');

async function bootstrap() {
  await connectDB();
  const app = createApp();

  if (!env.isTest) {
    startDailyRoiJob();
  }

  app.listen(env.PORT, () => {
    logger.info(`Nexachain API listening on port ${env.PORT}`, {
      env: env.NODE_ENV,
    });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', { error: err.message, stack: err.stack });
  process.exit(1);
});
