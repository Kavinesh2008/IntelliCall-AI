import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Validates req.body, req.query, and req.params against Zod schemas.
 */
export const validate = (schemas = {}) => (req, _res, next) => {
  const validationErrors = [];

  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) {
      continue;
    }

    const parsed = schema.safeParse(req[part]);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        validationErrors.push({
          location: part,
          field: issue.path.join('.') || part,
          message: issue.message,
        });
      }
    } else {
      req[part] = parsed.data;
    }
  }

  if (validationErrors.length > 0) {
    return next(
      new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', validationErrors)
    );
  }

  return next();
};
