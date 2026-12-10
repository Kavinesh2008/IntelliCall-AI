import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';

const normalizeError = (err) => {
  if (err instanceof ApiError) {
    return err;
  }

  // Malformed JSON request payload
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return new ApiError(HTTP_STATUS.BAD_REQUEST, 'Malformed JSON request body');
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', errors);
  }

  // Mongoose invalid ObjectId / type cast error
  if (err.name === 'CastError') {
    return new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Invalid ${err.path}: ${err.value}`
    );
  }

  // MongoDB duplicate unique index error
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const message =
      fields.length > 0
        ? `Duplicate value for field(s): ${fields.join(', ')}`
        : 'Duplicate resource conflict';
    return new ApiError(HTTP_STATUS.CONFLICT, message);
  }

  // JWT verification errors (prepared for Auth module)
  if (err.name === 'JsonWebTokenError') {
    return new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid authentication token');
  }

  if (err.name === 'TokenExpiredError') {
    return new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication token expired');
  }

  return new ApiError(
    err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR,
    err.message || 'Internal server error',
    [],
    err.stack
  );
};

export const errorHandler = (err, _req, res, _next) => {
  const normalized = normalizeError(err);

  if (!env.isProduction && normalized.statusCode >= 500) {
    console.error('[ERROR]', err);
  }

  const responseBody = {
    success: false,
    statusCode: normalized.statusCode,
    message:
      env.isProduction && normalized.statusCode >= 500
        ? 'Internal server error'
        : normalized.message,
    errors: normalized.errors,
    ...(env.isProduction ? {} : { stack: normalized.stack }),
  };

  res.status(normalized.statusCode).json(responseBody);
};
