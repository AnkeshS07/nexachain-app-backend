const { StatusCodes } = require('http-status-codes');

/**
 * Wrap async route handlers so rejected promises reach error middleware.
 * @param {(req, res, next) => Promise<unknown>} fn
 */
function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Parse pagination from validated query or raw query with safe defaults.
 * @param {object} query
 * @param {{ defaultLimit?: number, maxLimit?: number }} [opts]
 */
function getPagination(query, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const rawLimit = Number(query.limit) || defaultLimit;
  const limit = Math.min(Math.max(1, rawLimit), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

function assertFound(resource, message = 'Resource not found') {
  if (!resource) {
    const { AppError } = require('../utils/AppError');
    throw new AppError(message, StatusCodes.NOT_FOUND);
  }
  return resource;
}

module.exports = { asyncHandler, getPagination, assertFound };
