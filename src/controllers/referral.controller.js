const dashboardService = require('../services/dashboard.service');
const { success } = require('../utils/apiResponse');
const { asyncHandler, getPagination } = require('../utils/asyncHandler');

const direct = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDirectReferrals(req.user._id);
  return success(res, { message: 'Direct referrals', data });
});

const tree = asyncHandler(async (req, res) => {
  const data = await dashboardService.getReferralTree(req.user._id);
  return success(res, { message: 'Referral tree', data });
});

const income = asyncHandler(async (req, res) => {
  const { page, limit } = getPagination(req.query);
  const result = await dashboardService.listReferralIncome(req.user._id, { page, limit });
  return success(res, {
    message: 'Referral income history',
    data: result.items,
    meta: result.meta,
  });
});

module.exports = { direct, tree, income };
