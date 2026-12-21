import pino from 'pino';
import pinoHttp from 'pino-http';

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F]/g;
const ANSI_ESCAPE_RE = /\x1B\[[0-?]*[ -/]*[@-~]/g;

export const sanitizeLogValue = (val, maxLen = 200) => {
  if (val === undefined || val === null) return '';
  return String(val)
    .replace(ANSI_ESCAPE_RE, '')
    .replace(CONTROL_CHARS_RE, ' ')
    .trim()
    .slice(0, maxLen);
};

export const stripQueryString = (rawUrl) => {
  const clean = sanitizeLogValue(rawUrl || '/', 300);
  const qIdx = clean.indexOf('?');
  return qIdx === -1 ? clean : clean.slice(0, qIdx);
};

const isProd = (process.env.NODE_ENV || 'production') === 'production';
const slowRequestThresholdMs = Math.max(50, Number(process.env.SLOW_REQUEST_MS || 750));

export const logger = pino({
  // Default 'warn' in production so fast 2xx requests do not burn CPU on 0.1 vCPU
  level: process.env.LOG_LEVEL || (isProd ? 'warn' : 'debug'),
  base: undefined,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.newPassword',
      '*.currentPassword',
      '*.mobileNo',
      '*.profilePicUrl',
      '*.token',
      '*.refreshToken',
      '*.csrfToken',
    ],
    censor: '[REDACTED]',
  },
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: sanitizeLogValue(req.method, 16),
        url: stripQueryString(req.originalUrl || req.url),
        ip: sanitizeLogValue(req.ip, 64),
        userAgent: sanitizeLogValue(req.headers?.['user-agent'], 160),
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
});

export const createHttpLogger = () =>
  pinoHttp({
    logger,
    genReqId: (req) => req.requestId || 'unknown',
    autoLogging: {
      ignore: (req) => req.url === '/healthz' || req.url === '/readyz' || req.url === '/',
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      const elapsed = res.responseTime ?? 0;
      if (elapsed >= slowRequestThresholdMs) return 'warn';
      // In production (default 'warn'), silent drops fast 2xx/3xx logs cleanly
      return isProd ? 'silent' : 'info';
    },
    customProps: (req) => ({
      requestId: req.requestId,
      userRole: req.user?.role || 'anonymous',
    }),
    customSuccessMessage: (req, res) =>
      `${sanitizeLogValue(req.method, 12)} ${stripQueryString(req.originalUrl || req.url)} -> ${res.statusCode}`,
    customErrorMessage: (req, res, err) =>
      `${sanitizeLogValue(req.method, 12)} ${stripQueryString(req.originalUrl || req.url)} -> ${res.statusCode} (${sanitizeLogValue(err?.name, 40)})`,
  });
