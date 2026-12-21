import { runWithRequestContext } from '../utils/requestContext.js';

const EXTENDED_TIMEOUT_RE = /\/(submit|login)$/;

const noopResMethod = function () {
  return this;
};

export const requestTimeoutMiddleware = (overrideMs) => (req, res, next) => {
  const defaultMs = Number(process.env.ROUTE_TIMEOUT_MS || 15000);
  const submitOrLoginMs = Number(process.env.LONG_ROUTE_TIMEOUT_MS || 25000);
  const chosenMs =
    overrideMs !== undefined
      ? Number(overrideMs)
      : EXTENDED_TIMEOUT_RE.test(req.path || '')
      ? submitOrLoginMs
      : defaultMs;
  const effectiveMs = Math.max(10, chosenMs);
  let completed = false;
  const reqContext = { aborted: false, deadlineAt: Date.now() + effectiveMs };

  const timer = setTimeout(() => {
    if (completed || res.headersSent) return;
    req.timedOut = true;
    reqContext.aborted = true;
    res.setHeader('Retry-After', '3');
    res.status(503).json({
      message: 'Request timed out under heavy load. Please try again.',
      requestId: req.requestId,
    });
    // Guard against late async controller callbacks triggering ERR_HTTP_HEADERS_SENT
    res.status = noopResMethod;
    res.json = noopResMethod;
    res.send = noopResMethod;
    res.end = noopResMethod;
    res.setHeader = noopResMethod;
    res.cookie = noopResMethod;
    res.clearCookie = noopResMethod;
  }, effectiveMs);
  timer.unref();

  const onFinish = () => {
    completed = true;
    clearTimeout(timer);
  };

  const onClose = () => {
    if (!completed && !res.writableEnded) {
      reqContext.aborted = true;
    }
    completed = true;
    clearTimeout(timer);
  };

  res.on('finish', onFinish);
  res.on('close', onClose);
  runWithRequestContext(reqContext, next);
};
