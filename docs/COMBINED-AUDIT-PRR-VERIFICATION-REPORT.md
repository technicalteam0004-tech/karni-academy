# Karni Academy — Combined Verification, Security Audit, Performance & Production Readiness Report

**Repository:** `c:\komal\Karni-Academy` | **Commit:** `66eba16` | **Date:** `2026-12-21`
**Stack:** Node.js + Express 4 + Mongoose (`MongoDB Atlas`) · React 19 + Vite (`Vercel`) · Target API Host (`Render Free: 512 MB RAM, 0.1 vCPU, 1 instance`)

---

## Table of Contents
1. [Executive Summary & Overall Status](#1-executive-summary--overall-status)
2. [Verified Test & Tool Execution Results](#2-verified-test--tool-execution-results)
3. [Security, Scalability & Performance Audit Scorecard (8.9 / 10)](#3-security-scalability--performance-audit-scorecard-89--10)
4. [Production Readiness Review (PRR) — Hard Gates & Verdict (`NO-GO`)](#4-production-readiness-review-prr--hard-gates--verdict-no-go)
5. [Prior-Findings Re-Verification Matrix](#5-prior-findings-re-verification-matrix)
6. [Performance & Docker Load-Test Verification (`0.1 vCPU / 512 MB`)](#6-performance--docker-load-test-verification-01-vcpu--512-mb)
7. [Open Findings & Prioritised Remediation Roadmap](#7-open-findings--prioritised-remediation-roadmap)
8. [Owner Host Confirmation & Go-Live Checklist](#8-owner-host-confirmation--go-live-checklist)
9. [Source Deliverables Index](#9-source-deliverables-index)

---

## 1. Executive Summary & Overall Status

| Assessment | Score / Status | Key Takeaway |
|---|---:|---|
| **Security & Scaling Audit** | **8.9 / 10** *(Security `8.9`, Scalability `8.5`, Performance `9.2`)* | Core app security, memory caps (`131.7 MB` peak RSS), quiz fetch (`p95 498.8 ms`), and idempotent submissions (`0%` errors) are strong. Verdict: **ONLY WITH CONDITIONS**. |
| **Production Readiness Review (PRR)** | **8.0 / 10** · **`6 / 12` Gates PASS** | Verdict: **NO-GO** until 6 failing/unverified launch gates (`G4` frontend audit, `G6` backup/restore, `G7` peak login burst / Docker Run 6, `G9` rollback drill, `G10` minors' privacy, `G12` live monitoring/alerts) and frontend lint (`77` errors) are closed. |
| **Backend Automated Suite** | **12 / 12 files (`68 / 68` tests) PASS** | Auth, CSRF, server-authoritative exam flow, Zod validation, `sharp` WebP media security, ownership checks, logging/auditing, and Render scaling safeguards all pass. |
| **Frontend Production Build** | **PASS (`3.75s`)** | Main JS bundle split from `1,979.23 kB` monolith down to **`308.15 kB` (`101.33 kB` gzip)** with on-demand `jspdf` (`399.20 kB`) and `exceljs` (`927.21 kB`). |

---

## 2. Verified Test & Tool Execution Results

### 2.1 Backend Unit & Integration Suite (`npm --prefix backend test`)
- **Result:** **12 / 12 test files passed — 68 / 68 tests passed** (`13.39s`) + `node --check server.js` exit `0`.

| Test File | Passed | Coverage Summary |
|---|---:|---|
| `backend/tests/task0-metrics.test.js` | 3 / 3 | `/api/internal/metrics` key guard & runtime stats |
| `backend/tests/task1-defaults.test.js` | 11 / 11 | Boot `env.js` fail-safe validation & no default credentials |
| `backend/tests/task2-csrf.test.js` | 4 / 4 | CSRF Origin allow-list, `X-CSRF-Token`, production CORS |
| `backend/tests/task3-auth.test.js` | 6 / 6 | `HS256` 15m JWTs, password policy, `tokenVersion` revocation |
| `backend/tests/task4-exam-integrity.test.js` | 8 / 8 | Server `Attempt`, `expiresAt`, violations, negative marking, `E11000` idempotency |
| `backend/tests/task5-validation.test.js` | 5 / 5 | Strict `.strict()` Zod schemas, NoSQL key stripping, allow-lists |
| `backend/tests/task6-media-privacy.test.js` | 4 / 4 | Magic-byte + `sharp` 256x256 WebP, private `/api/media`, leaderboard masking |
| `backend/tests/task7-server-hardening.test.js` | 4 / 4 | Safe 5xx/CastError/11000 responses, bounded LRU cache, limiters |
| `backend/tests/task8-authorization.test.js` | 5 / 5 | Role guards (`403`) & ownership checks (`404`) across resources |
| `backend/tests/task9-exports.test.js` | 2 / 2 | CSV/PDF formula neutralization (`= + - @ \t \r`) & Excel import Zod validation |
| `backend/tests/task10-render-scaling.test.js` | 13 / 13 | O(1) cache invalidation, `loadShed`, semaphore cancellation, rolling 5s EL lag, `mongoose.trusted`, shared-IP login keys |
| `backend/tests/task11-logging-audit.test.js` | 3 / 3 | Pino secret redaction, ANSI/CRLF stripping, append-only `AuditLog` |

### 2.2 Practical Launch Drills (`T1`–`T8`)

| Drill | Status | Directly Observed Result |
|---|---|---|
| **T1** Missing-env prod boot | **PASS** | `import('./config/env.js')` with `NODE_ENV=production` & missing vars exited with `EXIT: 1` (`[FATAL CONFIG ERROR] Environment validation failed: - FRONTEND_URL: ...`). |
| **T2** Route Role Matrix | **PASS** | Verified via route inspection + `task3` / `task8` Vitest: anonymous -> `401`, student on teacher route -> `403`, cross-teacher modify/results/retake -> `404`. |
| **T3** Live Atlas End-to-End Flow | **PASS** | Against real MongoDB Atlas (`seed-loadtest.mjs` 100 students + quiz `6b23811f89eeb06d30f576a7`): `/readyz 200`, `/healthz 200`, `/api/auth/csrf 200`, `POST /student/login 200`, `/student/home 200`, `/quiz/all 200`, `/quiz/:id 200`, `/start 201`, `/submit 201`, duplicate `/submit 200`, `/submissions/leaderboard/:quizId 200` (`1` row), `/api/internal/metrics 200` (`rssMb: 115.8`, `eventLoopP99Ms: 43.65`). |
| **T4** Docker `0.1 vCPU / 512 MB` Load Test | **PARTIAL** | Prior Run 5 captured real 0.1-CPU metrics (`B_quiz_fetch` `0% err, p95 498.8ms`; `C_submit_burst` `0% err, p95 2506.9ms`; `peakRssMb: 131.7 MB`); post-fix Run 6 could not run on host because `com.docker.service` is stopped after system reboot. |
| **T5** DB-Down & Signal Failure Drill | **PARTIAL PASS** | Unreachable `MONGO_URI=10.255.255.1:27017`: `/healthz 200` (`db: "connecting", bootMs: 54`), `/readyz 503`, `/api/quiz/all 503` (`Retry-After: 5`). *(Windows `child_process.kill('SIGTERM')` force-terminates cleanly only on Linux containers where `server.js` `SIGTERM` handler drains 20s).* |
| **T6** DB Backup & Restore Drill | **NOT RUN** | No `mongodump`/`mongorestore` drill executed yet; documented in `prr-output/blockers.md`. |
| **T7** Rollback Drill | **NOT RUN** | Render/Vercel previous-deploy rollback not rehearsed on live hosts yet. |
| **T8** Mobile / 3G / Refresh Smoke | **NOT RUN** | Manual Android Chrome & iOS Safari slow-3G checklist documented in `prr-output/prr-report.md`. |

### 2.3 Security, Audit, Lint & Build Tool Outputs
- **Backend `npm audit --omit=dev`:** `found 0 vulnerabilities`. Outdated: `dotenv 16.6.1 -> 18.0.10`, `express 4.22.3 -> 5.3.0`, `lru-cache 11.6.0 -> 11.6.4`, `mongoose 9.13.4 -> 9.13.6`.
- **Frontend `npm audit --omit=dev`:** **7 vulnerabilities (5 moderate, 2 high)** inside `exceljs@4.4.0` transitive tree (`unzipper <=0.12.4` High Zip Slip, `glob <=14.0.5`, `archiver`, `zip-stream`, `uuid <11.1.1`). Fails `.github/workflows/security.yml` `--audit-level=high` check.
- **Frontend `npm run lint` (`eslint .`):** Exit `1` — **117 problems (77 errors, 40 warnings)** (`react-hooks/set-state-in-effect`, `react-hooks/immutability`, `no-unused-vars`, `security/detect-object-injection` warnings; zero `no-unsanitized` or `dangerouslySetInnerHTML` errors).
- **Frontend `npm run build` (`vite build`):** Exit `0` (`3.75s`). Main chunk `308.15 kB` (`101.33 kB` gzip), CSS `53.76 kB` (`9.93 kB` gzip).
- **Git Secret Hygiene:** `.env` never committed in git history (`git log --stat -- "*.env"` empty); regex grep found zero hardcoded `mongodb+srv://`, `sk_live`, `AKIA`, `admin123`, or `dev_only_local_secret`.

---

## 3. Security, Scalability & Performance Audit Scorecard (`8.9 / 10`)

- **Security Pillar (40%): `8.9 / 10`** (`106.5 / 12`)
  - `A1` Broken Access Control (`8.7`) · `A2` Crypto & Secrets (`9.4`) · `A3` Injection (`9.4`) · `A4` Exam Integrity & Design (`7.7`) · `A5` Misconfiguration (`9.4`) · `A6` Vulnerable Components (`8.7`) · `A7` Auth & Session (`8.7`) · `A8` Software/Data Integrity (`8.7`) · `A9` Logging/Monitoring (`8.7`) · `A10` SSRF (`9.7`) · `A11` Frontend Security (`9.4`) · `A12` Privacy/Minors (`8.0`)
- **Scalability Pillar (30%, Render Free `512 MB / 0.1 CPU`): `8.5 / 10`** (`68.2 / 8`)
  - `B1` Memory Safety (`9.7`) · `B2` CPU & Event-Loop (`7.0`, capped by High `bcrypt` 0.1 CPU cost) · `B3` Overload/Concurrency (`8.7`) · `B4` DB Scalability (`8.7`) · `B5` Statelessness (`8.7`) · `B6` Resilience/Recovery (`9.7`) · `B7` Cold-Start/Availability (`8.7`) · `B8` Capacity Evidence (`7.0`, capped by 0.1 CPU login burst ceiling & pending Docker Run 6)
- **Performance Pillar (30%): `9.2 / 10`** (`73.8 / 8`)
  - `C1` API Latency/Queries (`8.7`) · `C2` Caching (`9.4`) · `C3` Payloads/Network (`9.4`) · `C4` Bundle/Load (`9.4`) · `C5` Frontend Runtime (`8.7`) · `C6` Client UX/Retries (`9.4`) · `C7` Observability (`9.4`) · `C8` Build/Config (`9.4`)
- **Overall Weighted Audit Score:** `(8.875 × 0.40) + (8.525 × 0.30) + (9.225 × 0.30) = 8.875` → **`8.9 / 10`**

---

## 4. Production Readiness Review (PRR) — Hard Gates & Verdict (`NO-GO`)

- **PRR Readiness Score (weighted `D1–D14`):** **8.0 / 10** (`D1` `8.7`, `D2` `8.7`, `D3` `8.7`, `D4` `7.0*`, `D5` `7.0*`, `D6` `9.7`, `D7` `7.0*`, `D8` `7.0*`, `D9` `7.0*`, `D10` `9.7`, `D11` `7.0*`, `D12` `9.0`, `D13` `9.0`, `D14` `9.0`)
- **PRR Verdict:** **NO-GO** (any Hard Gate FAIL blocks GO):

| Gate | Status | Summary |
|---|---|---|
| `G1` No default creds/secrets | **PASS** *(host UNVERIFIED)* | Boot Zod validation + `>=12` char seed guard + zero git secrets |
| `G2` Server-side auth & authz | **PASS** | Roles, `classGroup`, ownership `404`, pre-start answer stripping |
| `G3` CSRF protection | **PASS** | Origin allow-list + `X-CSRF-Token` double-submit; no `urlencoded` |
| `G4` No High/Crit prod vulns | **FAIL** | Frontend `exceljs` pulls `unzipper` (**2 High + 5 Mod**) failing CI audit |
| `G5` Exam integrity | **PASS** | Server `Attempt`, `expiresAt`, `timeTaken`, `/violation`, unique indexes, idempotent submit |
| `G6` Tested backup + restore | **FAIL** | No `mongodump`/`mongorestore` script or verified restore (`T6`) |
| `G7` Peak 150-user availability | **FAIL** *(conditional)* | `0.1 vCPU` handles ~45–55 logins/min (`1.0–1.8s`/bcrypt); needs 3–4m login stagger or `0.5 vCPU` + Docker Run 6 re-run |
| `G8` Graceful failure | **PASS** | Backoff DB connect, `503 Retry-After: 5` on disconnect, `SIGTERM` drain, safe errors |
| `G9` Rollback & recovery | **FAIL** | No documented rollback runbook or rehearsed `T7` drill |
| `G10` Minors' privacy basics | **FAIL** | No consent notice, no student delete cascade API, `mobileNo` in quiz CSV |
| `G11` Critical flows tested | **PASS** | Backend 68/68 automated tests + live Atlas smoke pass |
| `G12` Observability minimum | **FAIL** | External `/healthz` monitor & log alerts UNVERIFIED; `totalConnections: 0` metric bug |

---

## 5. Prior-Findings Re-Verification Matrix

- **Fixed Security Controls (20 items):** CSRF `urlencoded` + Origin check; default `admin/admin123` removal; JWT `>=32` secret + `HS256` + `15m` + rotating `RefreshToken` + zero PII; server `Attempt` deadlines + `timeTaken`/`disqualified` enforcement + `(quizId, studentId)` unique indexes; `/api/media` redirect removal + `sharp` 256x256 WebP; backend `npm audit` `0` vulns; registration rate-limit counting all attempts; uniform `'Invalid credentials'` + constant-time login; masked student leaderboard; regex escape + length cap; safe 5xx error handler; bounded LRU cache; `100kb` global body limit; `updateAchiever` field allow-list; `req.user.id` `createdBy`; `404` ownership checks; `vercel.json` CSP/HSTS/XFO; formula-safe `exportSafe.js`; `LOG_LEVEL=warn` + ANSI/control sanitization.
- **Partially Fixed:** Frontend `.xlsx` parser upgraded from `xlsx@0.18.5` to `exceljs@4.4.0` (`2 High` transitive `unzipper` advisories still break `--audit-level=high` CI gate).
- **Fixed Scalability Controls:** Native `bcrypt` + `AsyncSemaphore`; O(1) versioned cache invalidation + 2s debounce; `$lookup` paginated leaderboard (`limit <= 100`); `COMPRESSION_LEVEL=1`; `maxPoolSize=10, minPoolSize=2, family:4`; graceful `SIGTERM` + `/healthz` + `/readyz`; combined `/student/home` & `/teacher/home`; axios timeout, GET dedup/retry, `Idempotency-Key` 8x submit retry, `ColdStartBanner`, dynamic Vite code splitting.

---

## 6. Performance & Docker Load-Test Verification (`0.1 vCPU / 512 MB`)

### 6.1 Key Benchmark Milestones Observed
1. **`bcrypt` cost-10 directly measured inside `--cpus=0.1` Docker (`task-2561`):** `1,093 ms`, `1,003 ms`, `1,306 ms`, `1,795 ms` per compare (~`0.75–0.9` logins/sec sustainable max on 0.1 CPU).
2. **Progression across Docker Load-Test Runs (prior to host reboot):**
   - **Run 3:** `A_login` had `429: 78` (`authLimiter` IP collision) & `500: 1` (`MongoNetworkError` IPv6 `ENETUNREACH`); `D_leaderboard_20rps` had `400: 827` (Mongoose 9 `sanitizeFilter` `CastError` on `{ $ne: true }`).
   - **Run 4 (after `authRateLimitKeyGenerator`, `mongoose.trusted`, `family: 4`, `HASH_CONCURRENCY=1`):** `B_quiz_fetch` `0% err` (`38/38`), `C_submit_burst` `0% err` (`20/20` + `14` dupes), `D_leaderboard` `400: 0` (`779` `200`, `735` `503`), `A_login` `429: 0`, `500: 0`, `peakRssMb: 131.6`.
   - **Run 5 (after semaphore cancellation & 5s `authCache`):** `B_quiz_fetch` **`p50: 137 ms`, `p95: 498.8 ms`, `0% err`** (`46/46`); `C_submit_burst` **`p50: 381 ms`, `p95: 2506.9 ms`, `0% err`** (`38/38`); `A_login` `23` `200` / `42` `503` / `35` `network_err`; `D_leaderboard` `1063` `200` / `18` `429` / `1097` `503`; `peakRssMb: 131.7 MB`.
   - **Post-Run-5 Fixes Applied (awaiting Docker Run 6 once daemon starts):** Rolling 5-second `monitorEventLoopDelay` window (`EL_WINDOW_MS=5000`) in `backend/utils/metricsTracker.js` (fixes stuck cumulative lag triggering permanent `503` shedding), `HASH_QUEUE_MAX=20` fast-fail in `backend/utils/semaphore.js`, `httpServer.requestTimeout=35_000` in `backend/server.js`, and 3-failure `MetricsPoller` check in `backend/scripts/loadtest/run-loadtest.mjs`. Verified via Vitest (**68/68**) and Docker image rebuilt (`karni-backend-loadtest:latest`).

---

## 7. Open Findings & Prioritised Remediation Roadmap

### Phase 0 — Today (Critical Exam Blockers, <= 2 h)
1. **Docker `T4` Run 6:** Start Docker Desktop and re-run `karni-backend-loadtest` Scenarios A–D into `docs/perf/after.md` (`[BLK-4]`).
2. **Eliminate Duplicate `Student.findById`:** Reuse `req.user.className` in `startQuizAttempt` (`submissionController.js:66`) and `submitQuiz` (`submissionController.js:269`) (`PRR-7`).
3. **Config Sync & Login Cold-Start Retry:** Allow 1 retry on cold-start `502`/`503`/timeout in `api.js` for `/login` and align `.env.example` & `render.yaml` (`HASH_CONCURRENCY=1`, `HASH_QUEUE_MAX=20`, `AUTH_CACHE_TTL_SEC=5`).
4. **Backup & Rollback Drills:** Add `mongodump`/`mongorestore` script (`T6`) and `docs/RUNBOOKS.md` rollback + incident steps (`T7`), and arm external `/healthz` monitor + alert drain (`[BLK-3]`, `[BLK-5]`, `[BLK-7]`).

### Phase 1 — This Week (Before Pilot)
1. **Fix Frontend ESLint (`77` errors)** so `npm --prefix frontend run lint` exits `0` (`[BLK-2]`).
2. **Replace `exceljs`** with browser-safe `.xlsx` reader/writer (`0` High advisories on `npm audit --omit=dev --audit-level=high`) (`[BLK-1]`).
3. **Minors' Privacy:** Add `DELETE /api/teacher/students/:id` cascade, privacy notice/consent on `StudentRegister.jsx`, and omit `mobileNo` from `QuizResults` CSV (`[BLK-6]`).
4. **API/UI Polish:** Add `authLimiter`/`expensiveRouteLimiter` on `/auth/refresh` & `/achievers`, `paginationQuerySchema` on `/quiz/all`, debounce `QuizAttempt` `localStorage` saves from `1s` to `5s`, remove `user-scalable=no` in `index.html:12`, fix `getMongoosePoolStats()`.

### Phase 2 — Scale Beyond 1 Free Instance
1. Render Starter (`0.5 vCPU`) for `100–150+` simultaneous 1-min login bursts without `bcrypt` queueing or 15-min sleep.
2. Redis (`rate-limit-redis` + shared cache invalidation) before running `>= 2` API instances.
3. Cloudinary/S3 avatar offload & optional Mongoose transaction on `submitQuiz`.

---

## 8. Owner Host Confirmation & Go-Live Checklist

Owner must verify before exam day (unverifiable from repository alone):
- [ ] **Render Env Vars & Tier:** `NODE_ENV=production`, `JWT_SECRET` (`>=48` bytes), `MONGO_URI`, `FRONTEND_URL`, `METRICS_KEY`, `TRUST_PROXY_HOPS`, `HASH_CONCURRENCY=1`, `HASH_QUEUE_MAX=20`; choose Render Starter (`0.5 vCPU`) or enable pre-exam external `/healthz` pinger + 3–4 min login stagger on Free tier.
- [ ] **MongoDB Atlas:** IP allow-list locked down, least-privilege DB user, TLS only, `npm --prefix backend run sync-indexes` executed, pre-exam & post-exam `mongodump` snapshots tested.
- [ ] **Vercel Production & Legal:** Exact `https://` API origin verified in headers (`CSP`, `HSTS`, `XFO: DENY`), privacy/consent notice approved for students/minors (e.g., DPDP Act 2023).
- [ ] **Exam-Day T-60 -> T+60:** Monitor `/healthz`, `/readyz`, and `/api/internal/metrics` (`rssMb < 400`, `eventLoopDelayMs.p99`, `bcryptQueueLength`), export CSV/PDF post-exam, and disable temporary free-tier keep-alive pinger afterwards.

---

## 9. Source Deliverables Index

- Security & Performance Audit Report: [audit-output/audit-report.md](file:///c:/komal/Karni-Academy/audit-output/audit-report.md)
- Audit Machine Scorecard: [audit-output/scorecard.json](file:///c:/komal/Karni-Academy/audit-output/scorecard.json)
- Audit Remediation Tickets: [audit-output/fix-tickets.md](file:///c:/komal/Karni-Academy/audit-output/fix-tickets.md)
- Production Readiness Review Report: [prr-output/prr-report.md](file:///c:/komal/Karni-Academy/prr-output/prr-report.md)
- PRR Machine Scorecard: [prr-output/prr-scorecard.json](file:///c:/komal/Karni-Academy/prr-output/prr-scorecard.json)
- PRR Launch Blockers: [prr-output/blockers.md](file:///c:/komal/Karni-Academy/prr-output/blockers.md)
- Launch & Exam-Day Checklist: [prr-output/go-live-checklist.md](file:///c:/komal/Karni-Academy/prr-output/go-live-checklist.md)
- Architecture & Render Free Guide: [docs/ARCHITECTURE-RENDER-FREE.md](file:///c:/komal/Karni-Academy/docs/ARCHITECTURE-RENDER-FREE.md)
- Security Controls Checklist: [docs/security-checklist.md](file:///c:/komal/Karni-Academy/docs/security-checklist.md)
- Performance Baseline & Notes: [docs/perf/baseline.md](file:///c:/komal/Karni-Academy/docs/perf/baseline.md) · [docs/perf/after.md](file:///c:/komal/Karni-Academy/docs/perf/after.md)
