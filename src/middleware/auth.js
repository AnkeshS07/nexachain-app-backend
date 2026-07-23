const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { StatusCodes } = require('http-status-codes');
const { env } = require('../config/env');
const { AppError } = require('../utils/AppError');
const User = require('../models/User');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError('Authentication required', StatusCodes.UNAUTHORIZED);
    }
    const token = header.slice(7);
    const decoded = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user) {
      throw new AppError('User not found', StatusCodes.UNAUTHORIZED);
    }
    if (user.accountStatus !== 'active') {
      throw new AppError('Account is not active', StatusCodes.FORBIDDEN);
    }
    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired token', StatusCodes.UNAUTHORIZED));
    }
    next(err);
  }
}

/**
 * Timing-safe compare for ops admin job secret header (Postman / scripts).
 */
function requireAdminJobSecret(req, res, next) {
  const provided = req.headers['x-admin-job-secret'];
  const expected = env.ADMIN_JOB_SECRET;

  if (!provided || typeof provided !== 'string') {
    return next(new AppError('Forbidden', StatusCodes.FORBIDDEN));
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  const match = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!match) {
    return next(new AppError('Forbidden', StatusCodes.FORBIDDEN));
  }
  next();
}

module.exports = { authenticate, requireAdminJobSecret };
