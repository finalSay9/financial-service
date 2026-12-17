export function resolvePaging(q: { page?: number; limit?: number }) {
  const page = Math.max(q.page ?? 1, 1);
  const limit = Math.min(Math.max(q.limit ?? 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

export function pageResult<T>(items: T[], total: number, page: number, limit: number) {
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}
