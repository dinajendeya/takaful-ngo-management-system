export type PaginationParams = {
  page: number;
  limit: number;
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

/**
 * Calculates the Prisma skip and take values based on page and limit.
 */
export const getPagination = (page = 1, limit = 20) => {
  const safeLimit = Math.max(1, Math.min(limit, 100)); // Enforce max 100 per page
  const safePage = Math.max(1, page);
  
  return {
    skip: (safePage - 1) * safeLimit,
    take: safeLimit,
    page: safePage,
    limit: safeLimit,
  };
};

/**
 * Formats the pagination metadata to return to the client.
 */
export const buildPaginationMeta = (total: number, page: number, limit: number): PaginationMeta => {
  const totalPages = Math.ceil(total / limit);
  
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};