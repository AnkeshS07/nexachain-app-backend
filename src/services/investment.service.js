const Investment = require('../models/Investment');
const { env } = require('../config/env');
const { addDays, round2, startOfDay } = require('../utils/money');

/**
 * Create investment using server-controlled plan defaults only.
 * (Clients cannot override ROI % or duration — prevents economic abuse.)
 */
async function createInvestment(userId, { amount }) {
  const plan = {
    planName: env.DEFAULT_PLAN_NAME,
    dailyRoiPercentage: env.DEFAULT_DAILY_ROI_PERCENTAGE,
    durationDays: env.DEFAULT_DURATION_DAYS,
  };

  const startDate = startOfDay(new Date(), env.CRON_TIMEZONE);
  const endDate = addDays(startDate, plan.durationDays - 1);

  const investment = await Investment.create({
    user: userId,
    amount: round2(amount),
    planDetails: plan,
    startDate,
    endDate,
    dailyRoiPercentage: plan.dailyRoiPercentage,
    status: 'Active',
  });

  return investment;
}

async function listInvestments(userId, { page = 1, limit = 10 } = {}) {
  const skip = (page - 1) * limit;
  const filter = { user: userId };

  const [items, total] = await Promise.all([
    Investment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Investment.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

module.exports = { createInvestment, listInvestments };
