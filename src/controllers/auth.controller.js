const { StatusCodes } = require('http-status-codes');
const authService = require('../services/auth.service');
const { success } = require('../utils/apiResponse');
const { asyncHandler } = require('../utils/asyncHandler');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  return success(res, {
    statusCode: StatusCodes.CREATED,
    message: 'Registered successfully',
    data: result,
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return success(res, { message: 'Login successful', data: result });
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.user._id);
  return success(res, { message: 'Current user', data: user });
});

module.exports = { register, login, me };
