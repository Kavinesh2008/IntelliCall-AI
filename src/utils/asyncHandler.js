/**
 * Wraps async Express route handlers and forwards rejections to next().
 */
export const asyncHandler = (requestHandler) => (req, res, next) => {
  Promise.resolve(requestHandler(req, res, next)).catch(next);
};
