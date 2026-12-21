export const parsePagination = (query = {}, defaultLimit = 100, maxLimit = 100) => {
  const pageRaw = Number(query.page);
  const limitRaw = Number(query.limit);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 10000) : 1;
  const limit = Number.isInteger(limitRaw) && limitRaw >= 1 ? Math.min(limitRaw, maxLimit) : defaultLimit;
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

export const setPaginationHeaders = (res, { page, limit, total }) => {
  const totalPages = Math.max(1, Math.ceil((total || 0) / limit));
  res.setHeader('X-Page', String(page));
  res.setHeader('X-Limit', String(limit));
  res.setHeader('X-Total-Count', String(total || 0));
  res.setHeader('X-Total-Pages', String(totalPages));
  return totalPages;
};
