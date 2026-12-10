/**
 * Escapes special RegExp characters to safely construct search regex filters.
 */
export const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Normalizes page and limit query parameters for consistent pagination.
 */
export const parsePagination = (
  query = {},
  { defaultLimit = 20, maxLimit = 100 } = {}
) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const rawLimit =
    Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : defaultLimit;
  const limit = Math.min(rawLimit, maxLimit);
  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

/**
 * Builds standardized pagination metadata for ApiResponse.
 */
export const buildPaginationMeta = ({ total, page, limit }) => {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;

  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};
