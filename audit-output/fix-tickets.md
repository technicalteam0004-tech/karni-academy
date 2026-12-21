# Karni Academy — Prioritised Remediation Tickets

---

## Phase 0 — Today (Critical Exam Readiness, <= 2 Hours)

### [P0-1] Verify Post-Fix Container Under 0.1 vCPU / 512 MB Load Test
- **Severity:** Medium (closes `B3`, `B8` verification gap)
- **Files:** `backend/Dockerfile.loadtest`, `backend/scripts/loadtest/run-loadtest.mjs`, `docs/perf/after.md`
- **Steps:**
  1. Start **Docker Desktop** on Windows.
  2. Run `karni-backend-loadtest` with `--cpus=0.1 --memory=512m` and execute `npm run loadtest` (`SKIP_SOAK=true`).
  3. Record post-fix `A_login`, `B_quiz_fetch`, `C_submit_burst`, `D_leaderboard_20rps`, and `system` metrics in `docs/perf/after.md`.
- **Acceptance Test:** `network_err === 0` in `A_login`; `D_leaderboard_20rps` 503 shedding `< 10%` after 5s EL window resets; `processDied === false`; `peakRssMb < 400`.
- **Effort:** S (15 min)

### [P0-2] Eliminate Redundant `Student.findById` Queries in Quiz Start & Submit
- **Severity:** Medium (`B4`, `C1`)
- **Files:** `backend/controllers/submissionController.js` (`lines 66, 269`)
- **Steps:**
  1. In `startQuizAttempt` (`line 66`) and `submitQuiz` (`line 269`), check `typeof req.user.className === 'string'` before querying `Student.findById(studentId).select('className')` (matching `getQuizzes`, `getQuizById`, and `getLeaderboard`).
  2. Keep the fallback query when `req.user.className` is `undefined` so unit tests that mock `req.user` directly continue passing.
- **Acceptance Test:** `npm --prefix backend test` passes and `startQuizAttempt`/`submitQuiz` issue 1 fewer DB query per authenticated student call.
- **Effort:** S (15 min)

### [P0-3] Add 1-Retry Backoff for Cold-Start `POST /login` + Align Config Docs
- **Severity:** Medium (`B7`, `C8`)
- **Files:** `frontend/src/services/api.js` (`lines 221-224`), `backend/.env.example` (`lines 12, 38-39`), `render.yaml`
- **Steps:**
  1. Allow `maxRetries = 1` ONLY on `502`/`503`/network/timeout (never `401`/`429`) for `POST /student/login` & `POST /teacher/login` while `ColdStartBanner` is active.
  2. Update `backend/.env.example` & `render.yaml` so `HASH_CONCURRENCY=1`, `HASH_QUEUE_MAX=20`, `MONGO_MIN_POOL_SIZE=2`, and `AUTH_CACHE_TTL_SEC=5` match runtime defaults.
- **Acceptance Test:** First login attempt during server wake-up waits/retries once cleanly instead of failing immediately.
- **Effort:** S (20 min)

---

## Phase 1 — This Week (CI Green Gate, Privacy & Overload Hygiene)

### [P1-1] Fix All Frontend ESLint Errors (`77` Errors) to Unblock GitHub Actions CI
- **Severity:** Medium (`A8`, `C5`)
- **Files:** `frontend/src/components/AchieverModal.jsx`, `frontend/src/components/ProfileImageModal.jsx`, `frontend/src/components/Navbar.jsx`, `frontend/src/components/BottomNav.jsx`, `frontend/src/pages/student/*`, `frontend/src/pages/teacher/*`
- **Steps:**
  1. Move `fetch*` helpers above `useEffect` (wrapping in `useCallback` where needed) across dashboards/students/videos pages to satisfy `react-hooks/immutability`.
  2. Replace `setState` inside `useEffect` in modals with form reset on `key` prop or open/close handler (`react-hooks/set-state-in-effect`).
  3. Remove unused React/icon imports and dead `err` bindings.
- **Acceptance Test:** `npm --prefix frontend run lint` exits `0` with `0` errors.
- **Effort:** M (2–3 h)

### [P1-2] Eliminate `exceljs` High Audit Advisories in Frontend Production Tree
- **Severity:** Medium (`A6`, `A8`)
- **Files:** `frontend/package.json`, `frontend/src/pages/teacher/QuizEditor.jsx` (`lines 126, 191`)
- **Steps:**
  1. Replace `exceljs` with browser-only `read-excel-file` + `write-excel-file` (zero `unzipper`/`archiver` Node transitive dependencies) OR pin the maintained CDN SheetJS build with SRI/checksum verification.
  2. Preserve `.xlsx` magic-byte verification, `500`-row / `20`-col limits, and `importedMcqQuestionSchema` Zod checks.
- **Acceptance Test:** `npm --prefix frontend audit --omit=dev --audit-level=high` exits `0` with zero high/critical advisories, and `QuizEditor` Excel template download/upload works.
- **Effort:** M (2 h)

### [P1-3] Add Missing Route Limiters, Pagination Validation & Clean Error Logging
- **Severity:** Medium (`A1`, `A3`, `A9`, `B2`)
- **Files:** `backend/routes/authRoutes.js` (`line 51`), `backend/routes/achieverRoutes.js` (`line 21`), `backend/routes/quizRoutes.js` (`line 32`), `backend/utils/logger.js`, `backend/routes/authRoutes.js` (`line 74`)
- **Steps:**
  1. Add `authLimiter` (or dedicated refresh limiter) on `POST /api/auth/refresh` and `expensiveRouteLimiter` on `GET /api/achievers`.
  2. Add `validate({ query: paginationQuerySchema })` to `GET /api/quiz/all`.
  3. Call `memoryCache.del('auth:user:...')` inside `POST /api/auth/logout` when user cookie decodes cleanly.
  4. Strip full stack traces from Pino logs on expected 4xx/503 responses.
- **Acceptance Test:** All 12 backend Vitest suites pass; `/api/auth/refresh` enforces tighter rate limit.
- **Effort:** S (45 min)

### [P1-4] Debounce Quiz Draft `localStorage` Writes & Replace Blocking `alert()` Calls
- **Severity:** Medium (`C5`, `C6`)
- **Files:** `frontend/src/pages/student/QuizAttempt.jsx` (`lines 391, 413, 662, 710`)
- **Steps:**
  1. Persist `questionTimes` only every 5s (plus immediately on answer change, question navigation, and `beforeunload`) instead of synchronous `JSON.stringify` every 1s.
  2. Replace blocking `alert()` calls in auto-submit/failure handlers with non-blocking UI status banners.
- **Acceptance Test:** Countdown ticks zero synchronous `localStorage` writes on 4 out of 5 seconds; `vite build` passes cleanly.
- **Effort:** S (45 min)

### [P1-5] Student Account Deletion Cascade, Privacy Notice & Minimal CSV Exports
- **Severity:** Medium (`A12`)
- **Files:** `backend/routes/teacherAuthRoutes.js`, `backend/controllers/teacherAuthController.js`, `frontend/src/pages/auth/StudentRegister.jsx`, `frontend/src/pages/teacher/QuizResults.jsx` (`lines 89-98`)
- **Steps:**
  1. Add `DELETE /api/teacher/students/:id` (teacherOnly) removing the `Student`, their `Submission`s, `Attempt`s, `RefreshToken`s, and `Achiever` references + invalidating caches and logging an `AuditLog` event.
  2. Add a concise data usage notice on `StudentRegister.jsx`.
  3. Omit `mobileNo` from default `QuizResults` CSV export (keep roster export in `TeacherStudents` PDF).
- **Acceptance Test:** Deleting a student returns `200`, cascades all collections, and writes an append-only `AuditLog`.
- **Effort:** M (2 h)

---

## Phase 2 — This Month (Horizontal Readiness & Exam-Day Scale)

### [P2-1] Transactional `submitQuiz` Write & Optional Same-Origin Vercel Proxy (`SameSite=Strict`)
- **Severity:** Low/Medium (`A1`, `A4`, `F2`, `F15`)
- **Files:** `backend/controllers/submissionController.js` (`lines 315-346`), `frontend/vercel.json`
- **Steps:**
  1. Wrap `Submission.create` + `Attempt.updateOne` in a Mongoose ClientSession transaction (with graceful standalone fallback for local dev).
  2. Configure Vercel `/api/:path*` rewrite to Render API + `SAME_ORIGIN_PROXY=true` so cookies upgrade from `SameSite=None` to `SameSite=Strict`.
- **Effort:** M (2 h)

### [P2-2] Offload Avatars to Cloudinary/S3 & External Alerting Drain
- **Severity:** Low/Medium (`A9`, `B1`, `C3`)
- **Files:** `backend/utils/mediaHelper.js`, `backend/routes/mediaRoutes.js`, `backend/utils/auditLogger.js`
- **Steps:**
  1. Upload validated 256x256 WebP avatars to Cloudinary/S3 free tier and store signed/clean CDN URLs instead of base64 inside Mongo docs.
  2. Attach a Render log drain (BetterStack/Datadog) alerting on 401/429/5xx spikes.
- **Effort:** M (3–4 h)

### [P2-3] Shared Redis Store & Render Starter (`0.5 vCPU`) When Scaling Beyond 1 Instance or 100 Simultaneous 1-Min Logins
- **Severity:** High (`B2`, `B5`, `B8`)
- **Steps:**
  1. Upgrade Render Free (`0.1 vCPU`) → Starter (`0.5 vCPU`) for exam days (cuts cost-10 `bcrypt` from `~1.2s` to `~250ms`, enabling 240+ logins/min).
  2. Before adding `>= 2` instances, back `rateLimitMiddleware` with `rate-limit-redis` and `cache.js` with Redis pub/sub invalidation.
- **Effort:** L (Half-day + infra config)
