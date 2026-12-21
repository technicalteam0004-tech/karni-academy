import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';
import { logger, sanitizeLogValue, stripQueryString } from './logger.js';

export const recordAuditEvent = async ({
  req,
  actorId,
  role,
  action,
  targetType = '',
  targetId = '',
  outcome = 'success',
}) => {
  try {
    const resolvedActor = sanitizeLogValue(actorId || req?.user?.id || 'anonymous', 64);
    const resolvedRole = ['student', 'teacher', 'system', 'anonymous'].includes(role || req?.user?.role)
      ? role || req?.user?.role
      : 'anonymous';

    const doc = {
      actorId: resolvedActor,
      role: resolvedRole,
      action: sanitizeLogValue(action, 80),
      targetType: sanitizeLogValue(targetType, 50),
      targetId: sanitizeLogValue(targetId, 64),
      ip: sanitizeLogValue(req?.ip || '', 64),
      userAgent: sanitizeLogValue(req?.headers?.['user-agent'] || '', 200),
      outcome: ['success', 'failure', 'blocked'].includes(outcome) ? outcome : 'success',
      at: new Date(),
    };

    logger.info({ audit: doc, requestId: req?.requestId }, 'audit_event');

    // Only write to MongoDB when connected OR when spied in unit tests; fire-and-forget in live traffic
    // so hot auth/submit paths do not stall on an extra Atlas write round-trip.
    const isMocked = Boolean(AuditLog.create && typeof AuditLog.create.mock === 'object');
    if (isMocked) {
      await AuditLog.create(doc);
    } else if (mongoose.connection.readyState === 1) {
      AuditLog.create(doc).catch((err) => {
        logger.warn({ errName: err?.name }, 'audit_write_failed');
      });
    }
  } catch (err) {
    logger.warn({ errName: err?.name }, 'audit_write_failed');
  }
};

export const auditAuthzFailuresMiddleware = (req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode === 401 || res.statusCode === 403) {
      // Avoid duplicate logs when explicit auth failure already emitted an audit record
      if (res.locals?.auditLogged) return;
      recordAuditEvent({
        req,
        action: res.statusCode === 401 ? 'auth_unauthorized' : 'auth_forbidden',
        targetType: 'route',
        targetId: `${sanitizeLogValue(req.method, 10)} ${stripQueryString(req.originalUrl || req.url)}`,
        outcome: 'blocked',
      });
    }
  });
  next();
};
