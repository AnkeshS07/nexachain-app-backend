const { z } = require('zod');
const { env } = require('../config/env');

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  mobileNumber: z.string().trim().min(8).max(20),
  password: z.string().min(8).max(128),
  referralCode: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.string().trim().min(3).max(32).optional()
  ),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

/**
 * Clients may only set amount. Plan economics are server-controlled (security + fairness).
 * Unknown keys (e.g. dailyRoiPercentage) are rejected.
 */
const createInvestmentSchema = z
  .object({
    amount: z.coerce
      .number()
      .min(env.MIN_INVESTMENT, `Minimum investment is ${env.MIN_INVESTMENT}`)
      .max(env.MAX_INVESTMENT, `Maximum investment is ${env.MAX_INVESTMENT}`),
  })
  .strict();

const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
});

const runRoiSchema = z.object({
  date: z.string().optional(),
  force: z.coerce.boolean().optional().default(false),
});

module.exports = {
  registerSchema,
  loginSchema,
  createInvestmentSchema,
  paginationSchema,
  runRoiSchema,
};
