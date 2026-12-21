const assignInPlace = (target, source) => {
  if (!target || typeof target !== 'object' || !source || typeof source !== 'object') return;
  for (const key of Object.keys(target)) {
    delete target[key];
  }
  for (const key of Object.keys(source)) {
    target[key] = source[key];
  }
};

const formatZodIssues = (issues = []) => {
  if (!Array.isArray(issues) || issues.length === 0) return 'Validation failed';
  return issues
    .slice(0, 5)
    .map((issue) => {
      const path = Array.isArray(issue.path) && issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    })
    .join('; ');
};

/**
 * Validates req.params, req.query, and req.body against strict Zod schemas.
 */
export const validate = ({ body, query, params } = {}) => (req, res, next) => {
  if (params) {
    const parsedParams = params.safeParse(req.params || {});
    if (!parsedParams.success) {
      return res.status(400).json({ message: formatZodIssues(parsedParams.error.issues) });
    }
    assignInPlace(req.params, parsedParams.data);
  }

  if (query) {
    const parsedQuery = query.safeParse(req.query || {});
    if (!parsedQuery.success) {
      return res.status(400).json({ message: formatZodIssues(parsedQuery.error.issues) });
    }
    assignInPlace(req.query, parsedQuery.data);
  }

  if (body) {
    const parsedBody = body.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      return res.status(400).json({ message: formatZodIssues(parsedBody.error.issues) });
    }
    req.body = parsedBody.data;
  }

  return next();
};
