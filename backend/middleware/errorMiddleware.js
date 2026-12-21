import crypto from 'crypto';
import { logger } from '../utils/logger.js';

const SAFE_REQ_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const ERROR_LOG_THROTTLE_MS = 10_000;
const recentErrorLogs = new Map();

const shouldLogError = (key) => {
  const now = Date.now();
  const last = recentErrorLogs.get(key) || 0;
  if (now - last < ERROR_LOG_THROTTLE_MS) {
    return false;
  }
  if (recentErrorLogs.size > 200) {
    recentErrorLogs.clear();
  }
  recentErrorLogs.set(key, now);
  return true;
};

export const requestIdMiddleware = (req, res, next) => {
  const incoming = req.headers['x-request-id'];
  const requestId =
    typeof incoming === 'string' && SAFE_REQ_ID_RE.test(incoming.trim())
      ? incoming.trim()
      : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    message: 'Endpoint not found',
    requestId: req.requestId,
  });
};

export const errorHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    return;
  }
  const requestId = req.requestId;

  if (err?.type === 'entity.too.large' || err?.statusCode === 413) {
    return res.status(413).json({
      message: 'Request payload is too large',
      requestId,
    });
  }

  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      message: 'Malformed JSON payload',
      requestId,
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      message: 'Invalid resource identifier',
      requestId,
    });
  }

  if (err?.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Request validation failed',
      requestId,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      message: 'Duplicate resource conflict',
      requestId,
    });
  }

  if (
    err?.name === 'MongoNetworkError' ||
    err?.name === 'MongoNetworkTimeoutError' ||
    err?.name === 'MongoServerSelectionError'
  ) {
    res.setHeader('Retry-After', '3');
    return res.status(503).json({
      message: 'Database connection busy. Please try again in a moment.',
      requestId,
    });
  }

  const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600
    ? err.statusCode
    : 500;

  if (status >= 500) {
    const dedupKey = `${err?.name || 'Error'}:${err?.message || 'Unknown'}`;
    if (shouldLogError(dedupKey)) {
      logger.error(
        {
          requestId,
          method: req.method,
          path: req.path,
          errorName: err?.name || 'Error',
          errorMessage: err?.message || 'Unknown error',
        },
        'unhandled_server_error'
      );
    }
    if (err?.retryAfter) {
      res.setHeader('Retry-After', String(err.retryAfter));
    }
    return res.status(status).json({
      message: status === 503 ? err.message : 'Internal Server Error',
      requestId,
    });
  }

  return res.status(status).json({
    message: err.message || 'Request failed',
    requestId,
  });
};
