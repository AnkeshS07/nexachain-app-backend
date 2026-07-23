const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGO_URI: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRY: z.string().default('7d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  CRON_SCHEDULE: z.string().default('0 0 * * *'),
  CRON_TIMEZONE: z.string().default('Asia/Kolkata'),
  MAX_LEVELS: z.coerce.number().int().min(1).max(20).default(5),
  LEVEL_PERCENTS: z.string().default('10,5,3,2,1'),
  DEFAULT_PLAN_NAME: z.string().default('Standard'),
  DEFAULT_DAILY_ROI_PERCENTAGE: z.coerce.number().positive().default(1),
  DEFAULT_DURATION_DAYS: z.coerce.number().int().positive().default(30),
  MIN_INVESTMENT: z.coerce.number().positive().default(100),
  MAX_INVESTMENT: z.coerce.number().positive().default(1000000),
  ADMIN_JOB_SECRET: z.string().min(8),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  TREE_MAX_DEPTH: z.coerce.number().int().min(1).max(50).default(10),
});

function loadEnv() {
  require('dotenv').config();
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment variables');
  }

  const env = parsed.data;
  const levelPercents = env.LEVEL_PERCENTS.split(',')
    .map((v) => Number(v.trim()))
    .filter((n) => !Number.isNaN(n));

  if (levelPercents.length < env.MAX_LEVELS) {
    throw new Error(
      `LEVEL_PERCENTS must provide at least MAX_LEVELS (${env.MAX_LEVELS}) values`
    );
  }

  return {
    ...env,
    levelPercents: levelPercents.slice(0, env.MAX_LEVELS),
    isProd: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
  };
}

const env = loadEnv();

module.exports = { env, loadEnv };
