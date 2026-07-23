const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const { env } = require('./config/env');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { openApiSpec } = require('./docs/openapi');

const authRoutes = require('./routes/auth.routes');
const investmentRoutes = require('./routes/investment.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const referralRoutes = require('./routes/referral.routes');
const roiRoutes = require('./routes/roi.routes');
const adminRoutes = require('./routes/admin.routes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      // Swagger UI needs inline scripts/styles
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    })
  );
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  if (!env.isTest) {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.get('/health', (req, res) => {
    res.json({ success: true, message: 'OK', data: { service: 'nexachain-api' } });
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { explorer: true }));

  app.use('/api/auth', authRoutes);
  app.use('/api/investments', investmentRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/referrals', referralRoutes);
  app.use('/api/roi', roiRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
