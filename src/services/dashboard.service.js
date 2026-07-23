const mongoose = require('mongoose');
const User = require('../models/User');
const Investment = require('../models/Investment');
const RoiHistory = require('../models/RoiHistory');
const ReferralIncome = require('../models/ReferralIncome');
const { env } = require('../config/env');

function toObjectId(id) {
  return id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(String(id));
}

async function getSummary(userId) {
  const oid = toObjectId(userId);
  const user = await User.findById(oid)
    .select('walletBalance totalRoiEarned totalLevelIncomeEarned')
    .lean();

  const [agg] = await Investment.aggregate([
    { $match: { user: oid, status: { $in: ['Active', 'Completed'] } } },
    { $group: { _id: null, totalInvestments: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);

  return {
    totalInvestments: agg?.totalInvestments || 0,
    investmentCount: agg?.count || 0,
    totalRoiEarned: user?.totalRoiEarned || 0,
    totalLevelIncomeEarned: user?.totalLevelIncomeEarned || 0,
    walletBalance: user?.walletBalance || 0,
  };
}

async function getCharts(userId) {
  const oid = toObjectId(userId);
  const roiSeries = await RoiHistory.aggregate([
    { $match: { user: oid, status: 'Credited' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
        amount: { $sum: '$amount' },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, date: '$_id', amount: 1 } },
  ]);

  const user = await User.findById(oid)
    .select('totalRoiEarned totalLevelIncomeEarned')
    .lean();

  return {
    roiOverTime: roiSeries,
    incomeSplit: [
      { name: 'ROI', value: user?.totalRoiEarned || 0 },
      { name: 'Level Income', value: user?.totalLevelIncomeEarned || 0 },
    ],
  };
}

async function listRoiHistory(userId, { page = 1, limit = 10 } = {}) {
  const skip = (page - 1) * limit;
  const filter = { user: userId };
  const [items, total] = await Promise.all([
    RoiHistory.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('investment', 'amount planDetails status')
      .lean(),
    RoiHistory.countDocuments(filter),
  ]);
  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function listReferralIncome(userId, { page = 1, limit = 10 } = {}) {
  const skip = (page - 1) * limit;
  const filter = { beneficiary: userId };
  const [items, total] = await Promise.all([
    ReferralIncome.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('source', 'fullName email referralCode')
      .populate('sourceInvestment', 'amount')
      .lean(),
    ReferralIncome.countDocuments(filter),
  ]);
  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getDirectReferrals(userId) {
  return User.find({ referredBy: userId })
    .select('fullName email referralCode mobileNumber createdAt walletBalance accountStatus')
    .sort({ createdAt: -1 })
    .lean();
}

async function buildReferralTree(userId, depth = 0, maxDepth = env.TREE_MAX_DEPTH) {
  if (depth >= maxDepth) return [];

  const children = await User.find({ referredBy: userId })
    .select('fullName email referralCode accountStatus createdAt')
    .lean();

  const nodes = [];
  for (const child of children) {
    const nested = await buildReferralTree(child._id, depth + 1, maxDepth);
    nodes.push({
      id: child._id,
      fullName: child.fullName,
      email: child.email,
      referralCode: child.referralCode,
      accountStatus: child.accountStatus,
      createdAt: child.createdAt,
      children: nested,
    });
  }
  return nodes;
}

async function getReferralTree(userId) {
  const root = await User.findById(userId)
    .select('fullName email referralCode accountStatus createdAt')
    .lean();

  const children = await buildReferralTree(userId);
  return {
    id: root._id,
    fullName: root.fullName,
    email: root.email,
    referralCode: root.referralCode,
    accountStatus: root.accountStatus,
    createdAt: root.createdAt,
    children,
  };
}

module.exports = {
  getSummary,
  getCharts,
  listRoiHistory,
  listReferralIncome,
  getDirectReferrals,
  getReferralTree,
};
