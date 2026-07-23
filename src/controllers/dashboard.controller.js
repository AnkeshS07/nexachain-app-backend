const dashboardService = require('../services/dashboard.service');
const { success } = require('../utils/apiResponse');
const { asyncHandler, getPagination } = require('../utils/asyncHandler');

const summary = asyncHandler(async (req, res) => {
  const data = await dashboardService.getSummary(req.user._id);
  return success(res, { message: 'Dashboard summary', data });
});

const charts = asyncHandler(async (req, res) => {
  const data = await dashboardService.getCharts(req.user._id);
  return success(res, { message: 'Dashboard charts', data });
});

const roiHistory = asyncHandler(async (req, res) => {
  const { page, limit } = getPagination(req.query);
  const result = await dashboardService.listRoiHistory(req.user._id, { page, limit });
  return success(res, {
    message: 'ROI history',
    data: result.items,
    meta: result.meta,
  });
});

module.exports = { summary, charts, roiHistory };
