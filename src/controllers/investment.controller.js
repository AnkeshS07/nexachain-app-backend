const { StatusCodes } = require('http-status-codes');
const investmentService = require('../services/investment.service');
const { success } = require('../utils/apiResponse');
const { asyncHandler, getPagination } = require('../utils/asyncHandler');

const create = asyncHandler(async (req, res) => {
  const investment = await investmentService.createInvestment(req.user._id, req.body);
  return success(res, {
    statusCode: StatusCodes.CREATED,
    message: 'Investment created',
    data: investment,
  });
});

const list = asyncHandler(async (req, res) => {
  const { page, limit } = getPagination(req.query);
  const result = await investmentService.listInvestments(req.user._id, { page, limit });
  return success(res, {
    message: 'Investments fetched',
    data: result.items,
    meta: result.meta,
  });
});

module.exports = { create, list };
