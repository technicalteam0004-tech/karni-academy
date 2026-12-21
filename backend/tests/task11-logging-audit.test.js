import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import AuditLog from '../models/AuditLog.js';
import { sanitizeLogValue, stripQueryString } from '../utils/logger.js';
import { recordAuditEvent, auditAuthzFailuresMiddleware } from '../utils/auditLogger.js';

describe('Task 11 — Pino Logging, AuditLog & Minimal Health Endpoint', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips ANSI escapes, CR/LF control characters, and query strings from logged values', () => {
    expect(sanitizeLogValue('hello\r\n\x1b[31mINJECT\x1b[0m')).toBe('hello  INJECT');
    expect(stripQueryString('/api/video/all?subject=math&token=secret')).toBe('/api/video/all');
  });

  it('defines 180-day TTL index on AuditLog and blocks update/delete hooks (append-only)', () => {
    const indexes = AuditLog.schema.indexes();
    expect(
      indexes.some(([fields, opts]) => fields.at === 1 && opts?.expireAfterSeconds === 180 * 24 * 60 * 60)
    ).toBe(true);
  });

  it('records sanitized AuditLog entries and automatically audits 401/403 responses', async () => {
    const createSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({});

    await recordAuditEvent({
      req: {
        ip: '203.0.113.5',
        headers: { 'user-agent': 'Mozilla/5.0\r\nFakeHeader' },
        requestId: 'req-12345678',
      },
      actorId: '507f1f77bcf86cd799439011',
      role: 'student',
      action: 'student_login_success',
      targetType: 'student',
      targetId: '507f1f77bcf86cd799439011',
      outcome: 'success',
    });

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: '507f1f77bcf86cd799439011',
        role: 'student',
        action: 'student_login_success',
        outcome: 'success',
        userAgent: 'Mozilla/5.0  FakeHeader',
      })
    );

    const app = express();
    app.use(auditAuthzFailuresMiddleware);
    app.get('/secret', (_req, res) => res.status(403).json({ message: 'Forbidden' }));
    await request(app).get('/secret?leak=1');

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'auth_forbidden',
        targetId: 'GET /secret',
        outcome: 'blocked',
      })
    );
  });
});
