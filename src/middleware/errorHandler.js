const { StatusCodes } = require('http-status-codes');
const { AppError } = require('../utils/AppError');
const { logger } = require('../utils/logger');
const { env } = require('../config/env');

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, StatusCodes.NOT_FOUND));
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || StatusCodes.INTERNAL_SERVER_ERROR;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  if (err.name === 'ValidationError') {
    statusCode = StatusCodes.BAD_REQUEST;
    message = 'Validation failed';
    details = Object.values(err.errors || {}).map((e) => e.message);
  }

  if (err.code === 11000) {
    statusCode = StatusCodes.CONFLICT;
    const fields = Object.keys(err.keyPattern || {});
    message = `Duplicate value for: ${fields.join(', ') || 'unique field'}`;
  }

  if (err.name === 'JsonWebTokenError') {
    statusCode = StatusCodes.UNAUTHORIZED;
    message = 'Invalid token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = StatusCodes.UNAUTHORIZED;
    message = 'Token expired';
  }

  if (err.name === 'ZodError') {
    statusCode = StatusCodes.BAD_REQUEST;
    message = 'Validation failed';
    details = err.errors?.map((e) => ({ path: e.path.join('.'), message: e.message }));
  }

  if (!err.isOperational && statusCode >= 500) {
    logger.error('Unhandled error', {
      message: err.message,
      stack: err.stack,
      path: req.originalUrl,
    });
  }

  const payload = {
    success: false,
    message: env.isProd && statusCode >= 500 ? 'Internal server error' : message,
    data: null,
  };
  if (details && !env.isProd) payload.details = details;
  if (!env.isProd && statusCode >= 500) payload.stack = err.stack;

  res.status(statusCode).json(payload);
}

module.exports = { errorHandler, notFoundHandler };
