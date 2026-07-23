const User = require('../models/User');
const ReferralIncome = require('../models/ReferralIncome');
const { env } = require('../config/env');
const { round2 } = require('../utils/money');
const { creditWallet } = require('./wallet.service');
const { logger } = require('../utils/logger');

/**
 * Resolve upline chain with one query per hop (max MAX_LEVELS), then batch-load
 * beneficiary docs once — avoids N×2 user lookups per ROI credit.
 */
async function resolveUplineChain(sourceUserId, maxLevels, session) {
  const orderedIds = [];
  let currentUserId = sourceUserId;

  for (let i = 0; i < maxLevels; i += 1) {
    const node = await User.findById(currentUserId)
      .select('referredBy')
      .session(session || null)
      .lean();

    if (!node?.referredBy) break;
    orderedIds.push(node.referredBy);
    currentUserId = node.referredBy;
  }

  if (!orderedIds.length) return [];

  const docs = await User.find({ _id: { $in: orderedIds } })
    .select('_id accountStatus')
    .session(session || null)
    .lean();

  const byId = new Map(docs.map((d) => [String(d._id), d]));
  return orderedIds.map((id) => byId.get(String(id))).filter(Boolean);
}

/**
 * Walk referredBy chain and credit level income after a successful ROI credit.
 */
async function distributeLevelIncome({
  sourceUserId,
  roiAmount,
  sourceInvestmentId,
  date,
  session,
}) {
  let credited = 0;
  const upline = await resolveUplineChain(sourceUserId, env.MAX_LEVELS, session);

  for (let index = 0; index < upline.length; index += 1) {
    const level = index + 1;
    const beneficiary = upline[index];

    if (beneficiary.accountStatus !== 'active') {
      logger.info('Skipping inactive upline for level income', {
        beneficiaryId: String(beneficiary._id),
        level,
      });
      continue;
    }

    const percent = env.levelPercents[level - 1] || 0;
    const levelAmount = round2((roiAmount * percent) / 100);
    if (levelAmount <= 0) continue;

    try {
      const incomeDoc = {
        beneficiary: beneficiary._id,
        source: sourceUserId,
        level,
        amount: levelAmount,
        date,
        sourceInvestment: sourceInvestmentId,
      };

      if (session) {
        await ReferralIncome.create([incomeDoc], { session });
      } else {
        await ReferralIncome.create(incomeDoc);
      }

      await creditWallet(beneficiary._id, levelAmount, session, {
        totalLevelIncomeEarned: levelAmount,
      });
      credited += 1;
    } catch (err) {
      if (err.code === 11000) {
        logger.info('Skipped duplicate referral income', {
          beneficiaryId: String(beneficiary._id),
          sourceInvestmentId: String(sourceInvestmentId),
          level,
          date,
        });
      } else {
        throw err;
      }
    }
  }

  return { credited };
}

module.exports = { distributeLevelIncome, resolveUplineChain };
