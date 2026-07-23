const { StatusCodes } = require('http-status-codes');
const { AppError } = require('../utils/AppError');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (err) {
      if (err.name === 'ZodError') {
        return next(
          new AppError('Validation failed', StatusCodes.BAD_REQUEST, err.errors?.map((e) => ({
            path: e.path.join('.'),
            message: e.message,
          })))
        );
      }
      next(err);
    }
  };
}

module.exports = { validate };
