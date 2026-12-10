import mongoose from 'mongoose';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Prevents non-health API requests from silently queuing or running when MongoDB is unavailable.
 */
export const requireDatabaseConnection = (req, _res, next) => {
  if (req.path === '/health' || req.path.startsWith('/health/')) {
    return next();
  }

  if (mongoose.connection.readyState !== 1) {
    return next(
      new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Database connection is unavailable. Please try again shortly.'
      )
    );
  }

  return next();
};
