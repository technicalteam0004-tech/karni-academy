# Karni Academy — Audit & Scoring Report

**Audit Date:** 2026-12-21 | **Git Commit:** `66eba16` | **Baseline Scorecard:** First `/audit-output/scorecard.json` snapshot

---

## 1. Executive Summary

- **Overall Score:** **8.9 / 10** (`Security: 8.9`, `Scalability: 8.5`, `Performance: 9.2` — Good)
- **Verdict — Safe for a real exam on Render Free?** **ONLY WITH CONDITIONS**
  - Code-level security, memory bounds (`131.7 MB` peak RSS vs `512 MB`), quiz fetch (`p95 498.8 ms`), aur idempotent exam submission (`0%` submit errors) production-ready hain.
  - Lekin Render Free (`0.1 vCPU`) par `bcrypt` cost-10 physically ~`1.0–1.8s` per login leta hai (~45–55 logins/minute), isliye 100–150 students agar **ek hi 60s window mein** login karein toh queue overflow (`503 Retry-After: 5`) aayega. Live exam ke liye students ka login 2–3 min pehle stagger karna (ya exam day par Render Starter `0.5 vCPU` lena) aur external `/healthz` keep-alive cron zaroori hai.
- **5 Most Urgent Actions:**
  1. **Re-run post-fix Docker `--cpus=0.1 --memory=512m` load test** once Docker Desktop daemon starts, to confirm `HASH_QUEUE_MAX=20` and rolling 5s `EL_WINDOW_MS` fix `A_login` `network_err` and `D_leaderboard` `503` shedding (`B3`, `B8`).
  2. **Reuse `req.user.className` inside `startQuizAttempt` and `submitQuiz`** (`backend/controllers/submissionController.js:66,269`) and make `Submission.create` + `Attempt.save` transactional/safe (`A4`, `B4`, `C1`).
  3. **Fix CI failures (`npm run lint` 77 errors & `exceljs` `unzipper` High audit)** (`A6`, `A8`, `C5`) taaki GitHub Actions green pass ho.
  4. **Document & enforce exam-day login stagger / keep-alive cron** (ya Render Starter `0.5 vCPU` upgrade for 100+ simultaneous 60s login bursts) (`B2`, `B7`, `B8`).
  5. **Add student deletion/retention endpoint & optional `mobileNo` omission from CSV results** (`A12`) plus update `backend/.env.example` & `render.yaml` defaults (`C8`).

---

## 2. Scorecard Table

| Area ID | Area | Score /10 | Confidence | C / H / M / L | One-line Reason |
|---|---|---:|---|---|---|---|
| **A1** | Broken Access Control | 8.7 | High | 0 / 0 / 1 / 1 | Role/ownership (`404`), `classGroup`, CSRF + Origin enforced; `/auth/refresh` & `/achievers` lack tighter limiters (`SameSite=None` when cross-site). |
| **A2** | Cryptographic Failures & Secrets | 9.4 | High | 0 / 0 / 0 / 2 | Strict `>=32` JWT secret, `HS256` pinned, zero PII in JWT, native `bcrypt`, clean git history; minor length leak in `timingSafeStringEqual`. |
| **A3** | Injection | 9.4 | High | 0 / 0 / 0 / 2 | `.strict()` Zod, `mongoSanitizeMiddleware`, `sanitizeFilter`, `mongoose.trusted`, formula-safe exports; `/quiz/all` lacks query schema validation. |
| **A4** | Insecure Design & Exam Integrity | 7.7 | High | 0 / 0 / 2 / 1 | Server `Attempt`/`expiresAt`/violations & E11000 idempotency; `submitQuiz` writes non-transactionally & `questionTimes` per-question clock is client-side. |
| **A5** | Security Misconfiguration | 9.4 | High | 0 / 0 / 0 / 2 | Zod boot env check, Helmet CSP/HSTS, Vercel CSP/XFO/HSTS; `vercel.json` allows `style-src 'unsafe-inline'` & `*.onrender.com`. |
| **A6** | Vulnerable & Outdated Components | 8.7 | High | 0 / 0 / 1 / 1 | Backend `npm audit --omit=dev` = 0 vulns; frontend `exceljs` drags `unzipper` High Zip Slip (browser-unreachable, breaks CI `--audit-level=high`). |
| **A7** | Identification & Auth Failures | 8.7 | High | 0 / 0 / 1 / 1 | Constant-time login, 5-attempt lockout, 10+ char policy, rotating refresh reuse detection; 5s `authCache` adds brief revocation window in prod. |
| **A8** | Software & Data Integrity | 8.7 | High | 0 / 0 / 1 / 1 | Magic-byte + `sharp` 256x256 WebP re-encode, `ALLOW_FIELDS` allow-list, Dependabot; `frontend-ci` lint/audit gates currently fail. |
| **A9** | Logging & Monitoring | 8.7 | High | 0 / 0 / 1 / 1 | Pino redaction, ANSI/CRLF stripping, append-only `AuditLog` (180d TTL); fire-and-forget audit writes drop on outage & no automated alerts. |
| **A10** | SSRF & Outbound Requests | 9.7 | High | 0 / 0 / 0 / 1 | Zero server outbound fetches of user URLs, `/api/media` redirect removed, strict YouTube host allow-list. |
| **A11** | Frontend Security | 9.4 | High | 0 / 0 / 0 / 2 | HttpOnly cookies only, `youtube-nocookie` sandboxed embeds, zero `dangerouslySetInnerHTML`; drafts stay if shared PC tab closed without logout. |
| **A12** | Privacy & Data Protection | 8.0 | High | 0 / 0 / 2 / 0 | Masked student leaderboard names & auth-gated avatars; lacks student delete/retention flow/consent & exports `mobileNo` in quiz CSV. |
| **B1** | Memory Safety | 9.7 | High | 0 / 0 / 0 / 1 | `--max-old-space-size=300`, 100kb body cap, bounded 46MB LRU buckets, `131.7 MB` Docker peak RSS; avatars <=100KB still stored as base64 in Mongo. |
| **B2** | CPU & Event-Loop Health | **7.0** *(cap 7.0)* | High | 0 / 1 / 0 / 1 | **High:** `bcrypt` cost-10 takes `1.0–1.8s` at `0.1 CPU`, spiking EL p99 to `~1s` during login storms; level-1 gzip & O(1) cache good. |
| **B3** | Concurrency Control & Overload | 8.7 | Medium | 0 / 0 / 1 / 1 | `loadShed` protects `/submit`/`/start`/`/healthz` & `singleFlight` prevents stampedes; latest `HASH_QUEUE_MAX=20` awaits post-reboot Docker re-run. |
| **B4** | Database Scalability | 8.7 | Medium | 0 / 0 / 1 / 1 | Compound indexes, `maxPoolSize=10, minPoolSize=2, family:4`, `maxTimeMS=8000`, `$lookup`; `submitQuiz`/`startQuizAttempt` repeat `Student.findById`. |
| **B5** | Statelessness & Horizontal Readiness | 8.7 | High | 0 / 0 / 1 / 1 | Quiz state (`Attempt`/`Submission`) & `RefreshToken` persisted in Mongo; caches/rate-limits/semaphores live in RAM (single instance only). |
| **B6** | Resilience & Recovery | 9.7 | High | 0 / 0 / 0 / 1 | Non-crashing DB retry backoff, `bufferCommands=false` 503 fail-fast, 20s `SIGTERM` drain, idempotent 8x submit retry. |
| **B7** | Cold-Start & Availability | 8.7 | Medium | 0 / 0 / 1 / 1 | Fast `/healthz`, `warmUpServer()` on login/register, 4s `ColdStartBanner`; `POST /login` doesn't auto-retry once if server fell asleep. |
| **B8** | Capacity Evidence | **7.0** *(cap 7.0)* | Medium | 0 / 1 / 1 / 0 | **High:** `0.1 CPU` limits login bursts to ~45–55/min (`B_quiz_fetch` `498ms`, `C_submit` `0% err` pass); post-Run-5 Docker re-run pending daemon. |
| **C1** | API Latency & Query Efficiency | 8.7 | High | 0 / 0 / 1 / 1 | `.lean()`, `.select()`, pre-serialized ETag JSON, `/home` batching; duplicate `Student.findById` in `start`/`submit` & `2.5s` p95 submit burst on `0.1 CPU`. |
| **C2** | Caching Strategy | 9.4 | High | 0 / 0 / 0 / 2 | 3 bounded LRU buckets, O(1) versioned invalidation, SWR, 2s debounced invalidation; `delByPrefix('quiz:')` flushes all quizzes on single edit. |
| **C3** | Payloads & Network | 9.4 | High | 0 / 0 / 0 / 2 | `MEDIA_FIELD_PROJECTION`, gzip level 1, `/home` endpoints; `StudentSubmissions` still calls 2 APIs & `/api/media` serves via Node API. |
| **C4** | Frontend Bundle & Load | 9.4 | High | 0 / 0 / 0 / 2 | Main bundle `308.15 kB` (`101.33 kB` gzip), lazy routes + dynamic `jspdf`/`exceljs`; `exceljs` dynamic chunk `927 kB` & missing `img` width/height. |
| **C5** | Frontend Runtime Efficiency | 8.7 | High | 0 / 0 / 1 / 1 | ESLint `react-hooks/set-state-in-effect` & `immutability` errors + 1s synchronous `localStorage.setItem` inside `QuizAttempt` countdown loop. |
| **C6** | Client Resilience & UX | 9.4 | High | 0 / 0 / 0 / 2 | 20s axios timeout, GET dedup & retry, `Idempotency-Key` 8x submit retry, `Skeleton` states; `POST /login` lacks 502/503 retry & `alert()` used. |
| **C7** | Observability for Performance | 9.4 | High | 0 / 0 / 0 / 2 | `/api/internal/metrics`, rolling 5s EL lag, slow-req logger, memory watchdog; `mongoosePool.totalConnections` reads private field (`0` in Docker). |
| **C8** | Build / Deploy Efficiency & Config | 9.4 | High | 0 / 0 / 0 / 2 | `render.yaml`, `.nvmrc`, `vercel.json` immutable assets; `.env.example` worker defaults slightly out of sync (`HASH_CONCURRENCY=2` vs `1`). |

### Pillar & Overall Arithmetic
- **Security (40%):** `(8.7 + 9.4 + 9.4 + 7.7 + 9.4 + 8.7 + 8.7 + 8.7 + 8.7 + 9.7 + 9.4 + 8.0) / 12 = 106.5 / 12 = 8.875` → **8.9 / 10**
- **Scalability (30%):** `(9.7 + 7.0 + 8.7 + 8.7 + 8.7 + 9.7 + 8.7 + 7.0) / 8 = 68.2 / 8 = 8.525` → **8.5 / 10**
- **Performance (30%):** `(8.7 + 9.4 + 9.4 + 9.4 + 8.7 + 9.4 + 9.4 + 9.4) / 8 = 73.8 / 8 = 9.225` → **9.2 / 10**
- **Overall Weighted Score:** `(8.875 × 0.40) + (8.525 × 0.30) + (9.225 × 0.30) = 3.550 + 2.5575 + 2.7675 = 8.875` → **8.9 / 10** (0 Critical findings; High caps applied on `B2` & `B8` = `7.0`).

---

## 3. Findings Register

| ID | Area | Severity | Title | Evidence (`file:line`) | Impact at Peak Scenario | Fix (One Line) | Effort | Ref |
|---|---|---|---|---|---|---|---|---|
| **F1** | B2, B8 | **High** | `bcrypt` cost-10 saturates `0.1 vCPU` (~`1.0–1.8s`/login) | `backend/utils/passwordHash.js:5`, `backend/utils/semaphore.js:119` (measured `1003–1795ms` in `--cpus=0.1` Docker) | 100 simultaneous logins in 60s exceed `~0.85/s` limit, shedding excess logins (`503`) and spiking EL lag (`~1s`) | Keep `HASH_CONCURRENCY=1, HASH_QUEUE_MAX=20`, stagger student logins 2–3m pre-exam, or use Render Starter (`0.5 vCPU`) on exam days | S / Infra | SRE |
| **F2** | A4 | Medium | `submitQuiz` writes `Submission` & `Attempt.status` without transaction | `backend/controllers/submissionController.js:329-345` | Crash between writes leaves `Attempt` `in_progress` briefly (self-healed via `E11000` on resubmit) | Wrap `Submission.create` & `Attempt.updateOne` in Mongoose session if Atlas replica set supports it | M | OWASP A04 |
| **F3** | A4 | Medium | Per-question timer `questionTimes` persisted/enforced client-side only | `frontend/src/pages/student/QuizAttempt.jsx:123,377-415` | Whole-quiz `expiresAt` is server-enforced, but tampered `localStorage` can stretch single-question time in `perQuestion` mode | Add optional per-question `questionStartedAt` server check on `/submit` if strict anti-tamper per question is required | M | OWASP A04 |
| **F4** | A6, A8 | Medium | Frontend `npm audit --omit=dev` flags 2 High (`unzipper` via `exceljs`) & CI fails | `frontend/package.json:18`, `.github/workflows/security.yml:50` (`npm audit`: 2 High, 5 Mod) | Browser `ArrayBuffer` mode doesn't hit `fs` Zip Slip, yet CI `--audit-level=high` blocks PR pipelines | Replace `exceljs` with maintained client-only `.xlsx` builder (`read-excel-file` + `write-excel-file` or `xlsx` CDN tarball) | M | OWASP A06 |
| **F5** | A8, C5 | Medium | Frontend ESLint fails with `77` errors (`set-state-in-effect`, `immutability`) | `frontend/src/components/AchieverModal.jsx:21`, `TeacherStudents.jsx:95`, `TeacherVideos.jsx:51` | CI `frontend-ci` fails (`eslint .` exit 1) & cascading hook re-renders slow low-end phones | Declare fetch helpers above `useEffect` (with `useCallback`) & replace effect `setState` sync with key-reset / event handlers | M | CWE-1059 |
| **F6** | C5 | Medium | Synchronous `localStorage.setItem(JSON.stringify(...))` every 1s in quiz timer | `frontend/src/pages/student/QuizAttempt.jsx:391,413` | Runs JSON serialization + storage sync I/O every second per student during `perQuestion` exams | Debounce/save every 5s and on answer selection / navigation / `beforeunload` only | S | Perf |
| **F7** | A1 | Medium | `POST /api/auth/refresh` & `GET /api/achievers` miss tighter limiters | `backend/middleware/rateLimitMiddleware.js:51`, `backend/routes/authRoutes.js:51`, `achieverRoutes.js:21` | Refresh spam or achiever listing only capped by 120 rpm global IP limiter | Apply `authLimiter`/user-keyed `expensiveRouteLimiter` to `/auth/refresh` and `/achievers` | S | OWASP A01/A04 |
| **F8** | A7 | Medium | `AUTH_CACHE_TTL_SEC=5` allows up to 5s revocation lag in prod | `backend/middleware/authMiddleware.js:12-47` | If an admin resets a compromised password during a quiz, old cookie remains accepted for <=5s unless cache key deleted | Acceptable `<=15s` trade-off; ensure `logout` also calls `memoryCache.del('auth:user:...')` | S | OWASP A07 |
| **F9** | A9 | Medium | `AuditLog.create` fire-and-forget drops events on DB outage; no alerts | `backend/utils/auditLogger.js:40-43` | Security events during DB downtime only appear on ephemeral container stdout | Attach Render log drain (BetterStack/Datadog) + webhook alert on 401/429 spike | S | OWASP A09 |
| **F10** | A12 | Medium | No student deletion/retention/consent flow; `mobileNo` included in CSV results | `frontend/src/pages/teacher/QuizResults.jsx:89-93`, `StudentRegister.jsx:1-64` | Minors' PII (`mobileNo`, `rollNo`, photo) retained indefinitely; quiz exports carry extra phone PII | Add teacher `DELETE /api/teacher/students/:id` cascade purge, consent notice, and omit `mobileNo` from CSV export | M | Privacy |
| **F11** | B3, B8 | Medium | Latest `HASH_QUEUE_MAX=20` & rolling 5s EL window await Docker Run 6 re-check | `backend/utils/semaphore.js:120`, `backend/utils/metricsTracker.js:35-48` | Run 5 predated these two fixes (Docker service stopped after reboot); Vitest & local Atlas smoke pass | Start Docker Desktop and re-run Scenarios A–D into `docs/perf/after.md` | S | SRE |
| **F12** | B4, C1 | Medium | `startQuizAttempt` & `submitQuiz` repeat `Student.findById` despite `req.user.className` | `backend/controllers/submissionController.js:66,269` | Adds 1 extra Atlas round-trip on every quiz start & submit (`2.5s` p95 on `0.1 CPU`) | Reuse `req.user.className` when `typeof req.user.className === 'string'` (already done in `getQuizzes`/`getQuizById`/`getLeaderboard`) | S | Perf |
| **F13** | B5 | Medium | In-memory cache & rate-limit counters prevent multi-instance scaling | `backend/utils/cache.js:26-55`, `backend/middleware/rateLimitMiddleware.js:6-9` | Counters/caches reset on restart; adding >=2 instances causes cache drift & limiter split | Keep single-instance on Render Free; switch to Redis (`rate-limit-redis`) before scaling horizontally | L | Architecture |
| **F14** | B7 | Medium | `POST /student/login` & `/teacher/login` don't auto-retry on `502`/`503`/timeout | `frontend/src/services/api.js:221-224` | If Render sleeps after 15m idle and wakes >20s, first login tap shows error requiring manual retry | Enable external `/healthz` monitor during exam hours and allow 1 idempotent retry on `502`/`503`/`ECONNABORTED` for login | S | UX/Avail |
| **F15** | A1 | Low | `SameSite=None` used whenever `SAME_ORIGIN_PROXY !== 'true'` | `backend/utils/cookieHelper.js:37-38` | Relies on Origin + `X-CSRF-Token` double-submit across Vercel/Render origins (solid, slightly wider cookie surface) | Proxy `/api/*` via Vercel rewrite and set `SAME_ORIGIN_PROXY=true` (`SameSite=Strict`) | M | ASVS V3 |
| **F16** | A2 | Low | `timingSafeStringEqual` returns early on length mismatch; `seedTeacher` skips common-pw list | `backend/utils/authSessionHelper.js:26-30`, `backend/utils/seedTeacher.js:15` | Negligible timing length hint on `mobileNo`; admin seed accepts any >=12-char string | Pad lengths or compare HMAC digests; call `validatePasswordStrength` in `seedTeacherAccount` | S | OWASP A02 |
| **F17** | A3, A5 | Low | `/quiz/all`, `/home` lack query validation; `vercel.json` uses `'unsafe-inline'` styles & `*.onrender.com`; `index.html` locks zoom | `backend/routes/quizRoutes.js:32`, `frontend/vercel.json:23`, `frontend/index.html:12` | Unused params ignored; permissive wildcard Render origin; accessibility zoom blocked | Add `paginationQuerySchema` to `/quiz/all`; pin exact Render origin in CSP; allow user-scalable zoom | S | OWASP A05 |
| **F18** | A9, B2 | Low | `pino-http` attaches full `err.stack` on 503 loadShed responses | `docker logs` Run 5 (`msg: "GET ... -> 503 (Error)"`) | Extra JSON log serialization work during 503 shedding bursts | Set `customAttributeKeys` / `serializers.err` to omit stack on expected 4xx/503 status codes | S | Perf/Logs |
| **F19** | A11, C6 | Low | `quiz_draft_*` remains in shared PC `localStorage` if tab closes without logout; `alert()` used | `frontend/src/pages/student/QuizAttempt.jsx:126,662,710`, `AuthContext.jsx:104` | Only non-secret draft answers persist if student skips Logout; blocking `alert()` pauses JS timer UX | Switch to inline banner instead of `alert()` and expire drafts after exam deadline | S | OWASP A11 |
| **F20** | B1, C3 | Low | Avatars stored as `<=100KB` WebP base64 in Mongo docs & served via Node API | `backend/utils/mediaHelper.js:11,150`, `routes/mediaRoutes.js:21-58` | Consumes Atlas M0 document storage and Node API bandwidth | Offload media to Cloudinary/S3 free tier CDN when scaling | M | Scalability |
| **F21** | C4, C7, C8 | Low | `metricsTracker.getMongoosePoolStats` reads private fields (`0`); `.env.example` doc drift; `img` lacks width/height | `backend/utils/metricsTracker.js:47-53`, `backend/.env.example:38-39`, `frontend/src/components/Navbar.jsx:41` | Live pool telemetry shows `0`; `.env.example` shows old `HASH_CONCURRENCY=2`/`HASH_QUEUE_MAX=100` | Read driver pool events or `connections.length`; align `.env.example` & `render.yaml` with `1`/`20`; add img `width`/`height` | S | SRE/Obs |

---

## 4. Prior-Findings Re-Verification Table

| Prior Finding | Current Status | Evidence (`file:line` / Output) |
|---|---|---|
| CSRF via `SameSite=None` + `urlencoded` | **FIXED** | `server.js` removed `urlencoded`; `requireJsonContentType` + `createCsrfMiddleware` double-submit (`backend/middleware/csrfMiddleware.js:22-77`, `frontend/src/services/api.js:129-134`) |
| Default `admin / admin123` seed | **FIXED** | Skips seeding unless env vars set and `>= 12` chars (`backend/utils/seedTeacher.js:8-20`) |
| Fallback JWT secret when `NODE_ENV !== production` | **FIXED** | `validateJwtSecret` enforces `>= 32` chars in all envs (`backend/utils/generateToken.js:10-27`, `backend/config/env.js:24-26`) |
| Client-trusted `timeTaken` / `disqualified` & no server deadline | **FIXED** | `Attempt` created server-side; `submitQuiz` enforces `expiresAt + 10s`, computes `timeTaken` on server, tracks violations via `/violation` (`backend/controllers/submissionController.js:59-345`) |
| Check-then-create race without unique index on `(quizId, studentId)` | **FIXED** | Unique compound indexes on `Attempt` (`Attempt.js:38`) and `Submission` (`Submission.js:79`) + idempotent `E11000` handling (`submissionController.js:331-339`) |
| `/api/media` redirect & arbitrary `http(s)://` avatar URLs | **FIXED** | Redirect deleted; serves verified binary `data:image/` only (`mediaRoutes.js:34-41`, `mediaHelper.js:103-107`) |
| `npm audit` criticals (`proxy-addr`, `mongodb`) & `xlsx 0.18.5` | **PARTIALLY FIXED** | Backend `npm audit --omit=dev` = **0 vulns**; `xlsx` replaced with `exceljs@4.4.0`, which still triggers 2 High (`unzipper`) + 5 Mod frontend audit warnings |
| Registration limiter skipping successful requests | **FIXED** | `registerLimiter` sets `skipSuccessfulRequests: false` (`backend/middleware/rateLimitMiddleware.js:84`) |
| Account / card-number enumeration | **FIXED** | Uniform `'Invalid credentials'` + constant-time dummy bcrypt on login (`studentAuthController.js:113-138`); generic register 400 (`studentAuthController.js:58`) |
| Leaderboard exposes `rollNo` | **FIXED** | Masked display names & omits `rollNo` for students (`backend/controllers/submissionController.js:24-32,592-622`) |
| Regex injection in video subject filter | **FIXED** | Escaped via `escapeRegExp` + `50` char cap + `new RegExp` (`backend/controllers/videoController.js:49,97,106`) |
| `error.message` leaked to clients | **FIXED** | Central `errorHandler` hides 5xx internals & maps Mongoose errors safely (`backend/middleware/errorMiddleware.js:45-110`) |
| Unbounded cache with attacker-controlled keys | **FIXED** | `LRUCache` capped at `1MB/25MB/20MB`, subject hashed with SHA-256 (`backend/utils/cache.js:30-53`, `videoController.js:98-100`) |
| 50 MB global body limit | **FIXED** | `100kb` global JSON parser; `3mb` scoped only to avatar routes (`backend/server.js:160-167`) |
| Mass assignment in `updateAchiever` | **FIXED** | Strict Zod schemas + explicit `ALLOWED_FIELDS` allow-list (`backend/controllers/achieverController.js:154-171`) |
| `createdBy` uses `req.user._id` (undefined) | **FIXED** | Uses `req.user.id` (`achieverController.js:131`, `quizController.js:69`, `videoController.js:71`) |
| No ownership checks | **FIXED** | Ownership verified returning `404` across quizzes, videos, achievers, results, and retake (`quizController.js:295`, `videoController.js:156`, `achieverController.js:150`, `submissionController.js:378,504`) |
| Frontend lacks CSP / `frame-ancestors` | **FIXED** | CSP + `frame-ancestors 'none'` + `X-Frame-Options: DENY` + `HSTS` added (`frontend/vercel.json:19-46`) |
| CSV formula injection in `QuizResults` export | **FIXED** | `csvCell` & `pdfCell` prefix `'` on `= + - @ \t \r` & use `Blob` URL (`frontend/src/utils/exportSafe.js:9-49`) |
| JWT contains PII, 7-day TTL, Bearer fallback | **FIXED** | Minimal claims `{ id, role, tv }`, `15m` access + rotating refresh token, Bearer disabled unless `ALLOW_BEARER_AUTH=true` (`generateToken.js:6,32`, `authMiddleware.js:22`) |
| Log injection via `x-forwarded-for` | **FIXED** | Uses `req.ip` with configured `TRUST_PROXY_HOPS` and strips ANSI/control chars (`backend/utils/logger.js:4-14,51`, `server.js:62-65`) |
| `bcryptjs` on main thread | **FIXED** | Replaced with native `bcrypt` in libuv pool bounded by `AsyncSemaphore` (`backend/utils/passwordHash.js:1-20`) |
| Unbounded Map cache & O(n) `delByPrefix` per submit | **FIXED** | Bounded `LRUCache` + O(1) versioned `delByPrefix` + 2s debounced invalidation (`backend/utils/cache.js:69-125`, `submissionController.js:45-54`) |
| Unpaginated leaderboard / students / results with `.populate()` | **FIXED** | `parsePagination(limit<=100)`, `$lookup` / batched `$in`, `.lean()`, `.select()` (`submissionController.js:561-610`, `teacherAuthController.js:250-305`) |
| Compression level 6 + verbose console logs | **FIXED** | `COMPRESSION_LEVEL=1` skipping binary media; Pino `LOG_LEVEL=warn` in prod (`server.js:85-100`, `logger.js:27`) |
| Pool min 5 / max 20 + `process.exit(1)` on DB fail + no shutdown | **FIXED** | `maxPoolSize=10, minPoolSize=2, family:4`, retry backoff without boot crash, 20s `SIGTERM` drain, `/healthz` (`db.js:60-110`, `server.js:125,208-242`) |
| No axios timeout/retry, no cold-start UX, eager heavy libs | **FIXED** | `20s` timeout, GET dedup + retry, `Idempotency-Key` 8x submit retry, `ColdStartBanner`, lazy routes & dynamic `jspdf`/`exceljs` (`api.js:50-275`, `App.jsx:9-47`, `vite build` `308 kB` main) |

---

## 5. What Is Done Well (Keep Unchanged)

- **Auth & Session Design:** `15m` minimal-claim `HS256` JWTs in HttpOnly cookies + rotating SHA-256 `RefreshToken` reuse detection (`authSessionHelper.js:87-96`) + `Origin` + double-submit `X-CSRF-Token` (`csrfMiddleware.js:41-77`).
- **Media Upload Pipeline:** Magic-byte signature inspection + 256x256 `sharp` WebP re-encoding (`mediaHelper.js:30-155`) + `private` CSP-sandboxed `/api/media` (`mediaRoutes.js:52-58`).
- **Quiz Exam Engine:** Server-authoritative `Attempt` deadlines (`expiresAt`), `evaluateQuizAnswers` with cached `answerKeyMap`, `E11000 -> 200` idempotent submits (`submissionController.js:331-339`), 8x client retry with persisted `localStorage` draft (`api.js:221-235`, `QuizAttempt.jsx:680-690`).
- **Memory & Cold-Start Resilience:** `--max-old-space-size=300`, 3 separate size-bounded `LRUCache` buckets, 10s watchdog (`400/460 MB`), `loadShed` protecting `/submit`/`/start`/`/healthz`, `warmUpServer()` on auth pages (`StudentLogin.jsx:9`), dynamic code-splitting (`308.15 kB` main chunk).

---

## 6. Peak-Load Walkthrough (120 Students on 512 MB / 0.1 vCPU)

### Legacy Pre-Hardening Baseline (from Prior Baseline Audit)
1. **120 Logins (60s):** `120` `bcryptjs` cost-10 hashes block the single JS event loop (~`120s+` CPU starved), causing health-check/API freeze (`ETIMEDOUT`), unindexed lookups + 50 MB parser risk. **First thing that breaks:** Event loop freezes on `bcryptjs` and timeouts cascade.
2. **120 Quiz Opens (10s):** `120 ×` un-coalesced `Quiz.findById` + `Student.findById` stampede Atlas; full question docs re-serialized 120 times.
3. **120 Submits (30s):** `360+` queries (`findOne` + `Quiz` + `create` + N `delByPrefix` scans), creating duplicate rows without unique `(quizId, studentId)` index.
4. **Teacher Leaderboard (every 5s):** Unpaginated `.find().populate().sort()` pulls full collection into RAM -> OOM risk >512 MB.

### Current Hardened State (Verified Architecture)
1. **120 Logins (60s):** `1` DB read + `1` `bcrypt` (`HASH_CONCURRENCY=1`, libuv thread, ~`1.1s`/login on `0.1 CPU`) + `1` `RefreshToken.create` + async `AuditLog`. Total in 60s on `0.1 CPU`: **~45–55 logins complete `200`** (`~131 MB` RSS); once `HASH_QUEUE_MAX=20` fills (~22s queue), excess bursts receive immediate `503 Retry-After: 5` instead of crashing. **First bottleneck hit:** `0.1 vCPU` `bcrypt` compute ceiling (`F1`). *(Mitigated in real exams by 2–3 min staggered login or `0.5 vCPU` Starter tier.)*
2. **120 Quiz Opens (10s):** `authCache` (`5s`) reduces `protect` Atlas hits cleanly; `getOrLoadQuizBundle` coalesces 120 requests into **1** DB read (`singleFlight`) + pre-serialized JSON; per-student `Submission`/`Attempt` uses indexed `(quizId, studentId)` lookup (`p95 498.8ms` verified in Docker Run 5 for `B_quiz_fetch`).
3. **120 Submits (30s):** Uses cached `answerKeyMap` (0 quiz query), `1` `Student.findById` *(removable via F12)*, `1` `Attempt` check, `1` unique-indexed `Submission.create` (`E11000 -> 200`), `1` `Attempt.save`, debounced `2s` cache invalidation. `loadShed` **never sheds** `/submit`. Peak RSS `~131.7 MB`.
4. **Teacher Leaderboard (every 5s):** Indexed `$match -> $sort -> $limit -> $lookup` pipeline cached 15s (`SWR` + `ETag` `304`), hitting memory in `<2ms` during cache hit; rolling 5s `elMonitor` clears stale lag spikes within 5s.

---

## 7. Tool Outputs Appendix

- **Backend `npm test` (`vitest run`):** **12 / 12 test files passed, 68 / 68 tests passed** (`13.39s`).
- **Backend `npm audit --omit=dev`:** `found 0 vulnerabilities`. Outdated: `dotenv 16.6.1 -> 18.0.10`, `express 4.22.3 -> 5.3.0`, `lru-cache 11.6.0 -> 11.6.4`, `mongoose 9.13.4 -> 9.13.6`.
- **Frontend `npm audit --omit=dev`:** **7 vulnerabilities (5 moderate, 2 high)** in `exceljs@4.4.0` dependency tree (`unzipper <=0.12.4` High, `glob <=14.0.5`, `archiver`, `zip-stream`, `uuid <11.1.1`).
- **Frontend `npm run lint` (`eslint .`):** Exit `1` — **117 problems (77 errors, 40 warnings)** (React 19 `react-hooks/set-state-in-effect`, `react-hooks/immutability`, `no-unused-vars`, `security/detect-object-injection` warnings; zero `no-unsanitized` or `dangerouslySetInnerHTML` errors).
- **Frontend `npm run build` (`vite build`):** Exit `0` (`3.75s`). Main chunk: `index.js` `308.15 kB` (`101.33 kB` gzip), `index.css` `53.76 kB` (`9.93 kB` gzip). Lazy chunks: `jspdf.es.min` `399.20 kB`, `exceljs.min` `927.21 kB`.
- **Secret Scan (`git log --stat -- "*.env"` + regex grep):** No `.env` committed in git history; zero hardcoded `mongodb+srv://`, `sk_live`, `AKIA`, `admin123`, or `dev_only_local_secret` matches (`gitleaks` CLI not installed locally; configured in `.github/workflows/security.yml`).
- **Live Functional Smoke Test (Node `server.js` against MongoDB Atlas):** `/readyz 200`, `/healthz 200`, `/api/auth/csrf 200`, `POST /student/login 200`, `/student/home 200`, `/quiz/all 200`, `/quiz/:id 200`, `/quiz/:id/start 201`, `/quiz/:id/submit 201`, duplicate `/submit 200`, `GET /api/submissions/leaderboard/:quizId 200` (`1` row), `/api/internal/metrics 200` (`rssMb: 115.8`, `eventLoopP99Ms: 43.65`).
- **Docker Load Test (`--cpus=0.1 --memory=512m`):**
  - *Prior Docker Run 5 (before latest `HASH_QUEUE_MAX=20` & rolling 5s EL window edits):* `B_quiz_fetch` (`46` reqs, `0%` err, `p50: 137ms`, `p95: 498.8ms`), `C_submit_burst` (`38` reqs, `0%` err, `p50: 381ms`, `p95: 2506.9ms`), `A_login` (`23` OK, `42` `503`, `35` `network_err`), `D_leaderboard_20rps` (`1063` OK, `18` `429`, `1097` `503` due to sticky cumulative `elMonitor`), `peakRssMb: 131.7 MB`.
  - *Current post-edit Docker re-run:* **Not run (`com.docker.service` stopped after host reboot)**.

---

## 8. Prioritised Remediation Roadmap

- **Phase 0 (Today, <=2 h) — Score Gain: Scalability `8.5 → 9.1`, Overall `8.9 → 9.2`**
  - Open Docker Desktop and run Docker Run 6 (`karni-backend-loadtest`) to confirm `network_err: 0` & recovered leaderboard (`F11`).
  - Reuse `req.user.className` in `startQuizAttempt` & `submitQuiz` (`F12`).
  - Verify Render production env vars (`JWT_SECRET`, `MONGO_URI`, `FRONTEND_URL`, `METRICS_KEY`, `BCRYPT_ROUNDS=10`, `HASH_CONCURRENCY=1`, `HASH_QUEUE_MAX=20`), external `/healthz` exam-day monitor, and optional `POST /login` retry (`F14`, `F21`).
- **Phase 1 (This Week) — Score Gain: Security `8.9 → 9.5`, Performance `9.2 → 9.5`, Overall `9.2 → 9.5`**
  - Fix all 77 ESLint errors + swap `exceljs` to browser-safe library with 0 `npm audit --omit=dev` highs so GitHub Actions CI passes (`F4`, `F5`).
  - Add `/auth/refresh` & `/achievers` limiters (`F7`), debounce 1s `localStorage` writes in `QuizAttempt` (`F6`), omit stack trace on expected 503s (`F18`), and add student deletion + consent notice + omit `mobileNo` from quiz CSV (`F10`).
- **Phase 2 (This Month) — Scale Past Single Free Instance**
  - Add Mongoose transaction wrapper for `submitQuiz` if on Atlas replica set (`F2`), strict per-question server timer enforcement if needed (`F3`), Redis cache + `rate-limit-redis` before adding instances (`F13`), Cloudinary/S3 avatar offload (`F20`), and Render Starter (`0.5 vCPU`) for `100+` concurrent 1-minute login bursts (`F1`).

---

## 9. Residual Risks, Assumptions & Unverified Host Checks

- **Unverified Host/Runtime Items:** Live Render env vars, Render proxy hop count (`TRUST_PROXY_HOPS`), MongoDB Atlas IP allow-list / least-privilege DB user / backup snapshots, Atlas `.explain('executionStats')` plans on live collection data, live Vercel deployment response headers, DNS/TLS config, and post-edit Docker Run 6 output (`com.docker.service` stopped during this session).
- **Assumptions:** Render Free single-instance mode remains 1 process (`cluster`/PM2 disabled per design); exam-day external monitor (`UptimeRobot` / `cron-job.org`) runs only during exam hours to stay within Render's 750 free monthly instance hours.
