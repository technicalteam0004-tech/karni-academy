# Karni Academy Security Controls & Monitoring Checklist

## Implemented Security Controls (OWASP Top 10 2021 / ASVS Level 2)

- **A01 Broken Access Control**
  - CSRF Origin/Referer allow-list + timing-safe double-submit `X-CSRF-Token` / `karni_csrf` cookie on all state-changing `/api` requests.
  - Strictly scoped ownership checks (`teacherId` / `createdBy === req.user.id` unless `isAdmin`) returning `404` to prevent object enumeration.
  - `classGroup` enforcement on quiz listing, details, start, submission, and leaderboard.
  - Authentication (`protect`) required on `/api/media/:type/:id`; external image URLs and `res.redirect` removed.
  - Explicit allow-lists on `/api/auth/me` and profile payloads; leaderboard student PII masked (`K*** P.`) with no `rollNo`/`mobileNo`.

- **A02 Cryptographic Failures**
  - Hard-coded JWT secret fallback removed (`JWT_SECRET >= 32` chars validated at boot via Zod).
  - JWTs pinned to `HS256`, `issuer`, `audience`, `15m` access TTL, containing minimal payload (`{ id, role, tv }`, zero PII).
  - Rotating opaque refresh tokens stored SHA-256 hashed in `RefreshToken` collection with reuse-detection family revocation.
  - Bcrypt cost `12` with `select: false` on password fields and `tokenVersion` + `passwordChangedAt` session revocation.

- **A03 Injection**
  - Strict Zod (`.strict()`) schemas for params, query, and body on all backend routes + central `validateObjectIdParam` (`400`).
  - Recursive NoSQL operator (`$` / `.`) and prototype-pollution key sanitizer (`mongoSanitizeMiddleware`) + `mongoose.set('sanitizeFilter', true)`.
  - Escaped regex search + normalized hashed cache keys in `videoController`.
  - Strict allow-listed YouTube URL parser + 11-char ID check (no `url.trim()` fallback) + `youtube-nocookie.com` sandboxed iframe embed.
  - Formula-neutralized (`= + - @ \t \r` prefixed with `'`) CSV `Blob` exports and PDF tables; `xlsx@0.18.5` replaced with `exceljs` enforcing `<= 2 MB`, `<= 500` rows, `<= 20` cols, first sheet, and Zod row validation.

- **A04 Insecure Design**
  - Server-authoritative exam lifecycle (`POST /api/quiz/:id/start`, `POST /api/quiz/:id/violation`, `POST /api/quiz/:id/submit`) with server-computed `expiresAt` and `timeTaken`.
  - Unique compound indexes `(quizId, studentId)` on `Attempt` and `Submission` preventing duplicate/parallel submissions (`409` on `E11000`).
  - Multi-tier rate limiting (`globalApiLimiter` 300/15m, `writeLimiter` 30/min, `registerLimiter` 5/hr counting all attempts, `authLimiter` 15/15m failed logins) and bounded LRU caches (`max: 500` general, `max: 100` / `32MB` media).
  - Strict JSON body size caps (`100kb` global, `3mb` strictly on avatar upload routes).

- **A05 Security Misconfiguration**
  - Fail-safe `NODE_ENV=production` default + Zod boot env validation rejecting localhost `MONGO_URI` in production.
  - Default `admin`/`admin123` credential fallbacks removed.
  - Explicit Helmet API headers (`default-src 'none'`, `frame-ancestors 'none'`, `HSTS`, `no-referrer`) and `frontend/vercel.json` CSP + `X-Frame-Options: DENY` + `Permissions-Policy` headers.
  - Safe central `errorHandler` concealing 5xx stack/error internals behind `{ message: 'Internal Server Error', requestId }`.
  - `autoIndex: false` in production (`npm run sync-indexes` deploys indexes explicitly).

- **A06 Vulnerable & Outdated Components**
  - `npm audit fix` and major safe upgrades completed (`express@^4.22.1`, `mongoose@latest` / `mongodb` patched, `xlsx` removed; backend `0` audit vulnerabilities).
  - Dependabot weekly monitoring + GitHub Actions security CI (`npm audit`, ESLint security plugins, Vitest, Vite build, Gitleaks).

- **A07 Identification & Authentication Failures**
  - Password complexity policy (`>= 10` chars, top-1000 common list rejected, cardNo/mobileNo/username match rejected).
  - Constant-time login (`runConstantTimeDummyBcrypt` + `timingSafeStringEqual`) with generic `"Invalid credentials"` responses.
  - Per-account DB lockout (5 failures -> 15m lock).

- **A08 Software & Data Integrity**
  - Mass-assignment prevention (`achieverController` allow-list, `.strict()` Zod body validation, client `timeTaken`/`disqualified` ignored).
  - `engines` pinned cleanly + `.nvmrc`.

- **A09 Logging & Monitoring**
  - Structured Pino HTTP logger with `requestId`, redacted headers/cookies/secrets, stripped query strings, ANSI/CRLF log injection sanitization.
  - Append-only `AuditLog` MongoDB collection with 180-day TTL index tracking auth, exam integrity, content mutations, and all `401`/`403` events.

- **A10 SSRF & Media Safety**
  - Server never fetches user-supplied URLs; `/api/media/:type/:id` serves exclusively `sharp`-re-encoded 256x256 WebP images verified by magic bytes (`<= 2 MB`), with `Content-Security-Policy: default-src 'none'; sandbox`.

---

## Monitoring & Alert Rules (Task 11.4)

Configure log/metrics alerts (e.g., Logtail / Datadog / Better Stack / MongoDB Atlas alerts) on structured Pino logs & `AuditLog`:

1. **Spike in `401` / `403` responses (`auth_unauthorized` / `auth_forbidden` / `*_login_failed`)**
   - *Threshold*: `> 25` failed auth/authz events within 5 minutes from one IP or `> 100` globally across 5 minutes.
   - *Action*: Inspect IP & User-Agent; verify if credential stuffing, broken frontend token refresh, or CSRF probing is occurring; block offending IP at WAF/Cloudflare if malicious.
2. **Spike in `429` Rate-Limit Rejections**
   - *Threshold*: `> 15` HTTP `429` responses in 5 minutes for any IP or route.
   - *Action*: Verify legitimate classroom NAT burst vs automated brute force / scraping; tune `TRUST_PROXY_HOPS` if multiple users share one upstream proxy IP incorrectly.
3. **Account Lockouts (`*_login_locked`)**
   - *Threshold*: `>= 5` distinct accounts locked out within 15 minutes (password spraying pattern) or repeated lockouts on a teacher account.
   - *Action*: Notify administrator and verify targeted accounts were not compromised.
4. **Registration Abuse from Single IP (`student_registered`)**
   - *Threshold*: `>= 5` registrations from one IP within 1 hour (matching `registerLimiter` trigger).
   - *Action*: Enable/rotate `REGISTRATION_CODE` in host environment variables to gate new sign-ups.
