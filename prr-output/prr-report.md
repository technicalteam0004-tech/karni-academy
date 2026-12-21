# Karni Academy — Production Readiness Review (PRR)

**Review Date:** 2026-12-21 | **Commit:** `66eba16` | **Environment Target:** Render Free (`512 MB RAM`, `0.1 vCPU`, 1 instance) + Vercel + MongoDB Atlas M0

---

## 1. Executive Summary

- **VERDICT:** **NO-GO** *(for immediate unmitigated launch; **2–3 days** focused blocker remediation to reach `GO WITH CONDITIONS` / `GO`)*
- **Readiness Score:** **8.0 / 10** *(weighted D1–D14; capped at `7.0` in 6 dimensions — score alone meets `8.0`, yet `6` hard gates currently FAIL)*
- **Hard Gates Passed:** **6 / 12 PASS** (`G1, G2, G3, G5, G8, G11`) | **6 / 12 FAIL (`G4, G6, G7, G9, G10, G12`)**
- **Top 5 Launch Blockers:**
  1. **`G7` / `D4` (Peak Load on `0.1 vCPU` + Docker Re-run Pending):** `bcrypt` cost-10 takes `1.0–1.8s`/login on `0.1 vCPU` (~45–55 logins/min), so 150 students logging in within 60s hits queue overflow (`503`). Post-fix Docker Run 6 could not run (`com.docker.service` stopped). Needs login stagger (>=3–4 min) or Render Starter (`0.5 vCPU`) + Docker Run 6 verification.
  2. **`G4` / `D14` (`frontend npm audit --omit=dev` High Advisories):** `exceljs@4.4.0` pulls `unzipper <=0.12.4` (**2 High + 5 Mod** advisories), failing GitHub Actions CI (`--audit-level=high`).
  3. **`D7` / `D9` (Frontend ESLint CI Failure):** `npm --prefix frontend run lint` exits `1` with **77 errors** (`react-hooks/set-state-in-effect`, `immutability`, unused imports), failing `frontend-ci` on every commit.
  4. **`G6` / `G9` (No Tested Backup/Restore or Rollback Drill):** `mongodump`/`mongorestore` (`T6`) aur Render/Vercel rollback (`T7`) abhi untested aur undocumented hain.
  5. **`G10` / `G12` (Minors' Privacy + Unverified Monitoring):** `StudentRegister` mein consent notice / student delete API nahi hai, `QuizResults` CSV mein `mobileNo` export hota hai, aur live uptime monitor / alerting hooks unverified hain.
- **Estimated Effort to Reach `GO`:** **~1–2 days** engineering (lint, `exceljs` swap, student delete/privacy, backup/rollback scripts & drills) + **owner host setup** (Render Starter vs staggered exam login, Atlas backup verification, external uptime monitor).

---

## 2. Hard Gates Table (`G1`–`G12`)

| Gate | Status | Evidence (`file:line` or Tool Output) | What Is Needed to Pass |
|---|---|---|---|
| **G1** No default creds/secrets | **PASS** *(host env UNVERIFIED)* | `backend/config/env.js:12-81` (`T1` exits `1` on missing vars), `utils/seedTeacher.js:8-20` (skips without env + `>=12` chars), `generateToken.js:10-27`, `git log` secret scan clean (`task-2795`) | Confirm real Render `JWT_SECRET` & teacher password via Owner Checklist |
| **G2** Server-side auth & authz | **PASS** | `protect`, `studentOnly`/`teacherOnly` across routes; `404` ownership checks (`quizController.js:295`, `videoController.js:156`, `achieverController.js:150`, `submissionController.js:378,504`); `task8` 5/5 tests pass | Already passing |
| **G3** CSRF protection | **PASS** | `urlencoded` removed; `requireJsonContentType` + `createCsrfMiddleware` checks Origin & `X-CSRF-Token` (`csrfMiddleware.js:22-77`, `task2-csrf.test.js` 4/4 pass) | Already passing |
| **G4** No High/Crit prod vulns | **FAIL** | Backend `npm audit --omit=dev` = **0**; Frontend `npm audit --omit=dev` = **7 vulns (2 High via `exceljs -> unzipper <=0.12.4`)** (`task-2729`); `.github/workflows/security.yml:50` fails | `[BLK-1]` Replace `exceljs` with browser-only `.xlsx` reader/writer with 0 High audit issues |
| **G5** Exam integrity | **PASS** | Unique indexes `(quizId, studentId)` (`Attempt.js:38`, `Submission.js:79`), server `expiresAt` & `timeTaken`, `/violation`, E11000 `200` idempotency (`submissionController.js:59-345`, `task4` 8/8 pass) | Optional `[F2]`/`[F3]` hardening in Phase 2 |
| **G6** Tested backup + restore | **FAIL** | MongoDB persists all durable data, but no backup script or tested restore (`T6: NOT RUN`) exists in repo; Atlas M0 backups UNVERIFIED | `[BLK-3]` Add `mongodump`/`mongorestore` script & run documented `T6` drill |
| **G7** Survives 150-user peak (512 MB / 0.1 CPU) | **FAIL** *(conditional)* | `--max-old-space-size=300`, bounded 46 MB LRU, `loadShed`, `131.7 MB` RSS; **but** `--cpus=0.1` `bcrypt` takes `1.0–1.8s` (~45–55 logins/min), overflowing 150 concurrent logins in 60s; Run 6 Docker verification pending | `[BLK-4]` Upgrade to Render Starter `0.5 vCPU` for exam days OR enforce 3–4m staggered login + complete Docker `T4` Run 6 |
| **G8** Graceful failure | **PASS** | `T5` drill proved `/healthz 200`, `/readyz 503`, `/api/* 503 Retry-After: 5` when DB down; `server.js:208-255` `SIGTERM` drain & safe `errorHandler` | Already passing |
| **G9** Rollback & recovery | **FAIL** | `autoIndex: false` + backward-compatible schemas exist, yet no documented Render/Vercel rollback runbook or `T7` drill exists | `[BLK-5]` Document rollback steps + incident plan & run `T7` drill on preview/staging |
| **G10** Minors' privacy basics | **FAIL** | Masked names on leaderboard (`submissionController.js:24-32`), auth-gated `/api/media`, **but no privacy notice/consent on `StudentRegister.jsx`, no student delete cascade API, and `mobileNo` in CSV (`QuizResults.jsx:89-93`)** | `[BLK-6]` Add student cascade delete API/UI, consent notice (owner legal check for DPDP Act 2023), drop `mobileNo` from CSV |
| **G11** Critical flows tested | **PASS** | `npm test` (`backend`): **12/12 files, 68/68 tests pass** covering login, role matrix, answer stripping, start/submit/idempotency/deadline, plus live Atlas smoke (`200`/`201`) | Keep maintained; add lint/E2E in `[BLK-2]` |
| **G12** Observability minimum | **FAIL** | Pino redacted logs, `/healthz`, `/readyz`, `/api/internal/metrics` exist; **no live uptime monitor (`UptimeRobot`), no alert drain configured (UNVERIFIED)**, and `mongoosePool.totalConnections` returned `0` | `[BLK-7]` Configure external `/healthz` monitor + log alerts & fix pool count telemetry |

---

## 3. Scored Readiness Dimensions (`D1`–`D14`)

| Dim | Area | Weight | Score /10 | Confidence | C/H/M/L | Reason |
|---|---|---:|---:|---|---|---|
| **D1** | Functional completeness | 12% | 8.7 | High | 0/0/1/1 | All exam/video/achiever/profile flows work; `achieverCreateBodySchema` drops dead `studentId`, missing student delete UI, `alert()` dialogs |
| **D2** | Security posture (OWASP) | 14% | 8.7 | High | 0/0/1/1 | Strong auth/CSRF/validation/media; `exceljs` CI high fail, missing `/auth/refresh` & `/achievers` limiters, 5s `authCache`, privacy gaps |
| **D3** | Reliability & resilience | 10% | 8.7 | High | 0/0/1/1 | DB backoff retry, `SIGTERM` drain, idempotent submit + 8x client retry; `POST /login` doesn't retry 1x on cold sleep & `Attempt` update non-tx |
| **D4** | Scalability & performance | 12% | **7.0** *(cap 7.0)* | Medium | 0/1/1/0 | **High:** `0.1 vCPU` `bcrypt` (~`1.0–1.8s`/login) bottlenecks 150 concurrent 60s logins + pending Docker Run 6; quiz fetch `498ms`, `131.7 MB` RSS |
| **D5** | Data management | 8% | **7.0** *(cap 7.0)* | Medium | 0/1/0/1 | **High:** No tested backup/restore (`T6`), base64 avatars inside Mongo docs, live Atlas limits/plans UNVERIFIED; good indexes |
| **D6** | Config & secrets | 5% | 9.7 | Medium | 0/0/0/1 | Strict Zod boot validation (`T1`), zero committed secrets; minor `.env.example` doc drift (`1`/`20` vs `2`/`100`), host vars UNVERIFIED |
| **D7** | Deployment & release eng | 6% | **7.0** *(cap 7.0)* | High | 0/1/0/0 | **High:** `frontend-ci` fails `eslint .` (`77` errors) & `npm audit` High (`exceljs`), and rollback drill (`T7`) missing; `render.yaml`/`vercel.json` solid |
| **D8** | Observability & ops | 7% | **7.0** *(cap 7.0)* | Medium | 0/1/0/2 | **High:** External uptime monitor & log alerts UNVERIFIED + no incident runbook for DB/quiz loss; `totalConnections: 0` in metrics |
| **D9** | Testing & quality | 8% | **7.0** *(cap 7.0)* | High | 0/1/0/0 | **High:** Frontend lint fails 77 hook/unused errors + zero frontend/E2E automated tests + pending Docker Run 6; backend 68/68 strong |
| **D10** | UX, a11y & compatibility | 5% | 9.7 | High | 0/0/0/1 | Shimmer skeletons, 4s cold-start banner, mobile bottom nav; `index.html:12` locks zoom (`user-scalable=no`) & `alert()` on quiz timeout |
| **D11** | Privacy, compliance & policy | 5% | **7.0** *(cap 7.0)* | High | 0/1/0/0 | **High:** Missing minors' consent/notice, student deletion workflow, and `mobileNo` included in CSV exports; leaderboard masking is solid |
| **D12** | Docs & maintainability | 3% | 9.0 | High | 0/0/1/0 | Clean `README`, `SECURITY.md`, `ARCHITECTURE-RENDER-FREE.md`; missing teacher/student operational runbooks & restore steps |
| **D13** | Cost & hosting fit | 3% | 9.0 | High | 0/0/1/0 | Render Free + Atlas M0 + Vercel documented (`750h` note); free tier needs staggered login + exam-window pinger vs Starter (`0.5 vCPU`) |
| **D14** | Supply chain & deps | 2% | 9.0 | High | 0/0/1/0 | Backend 0 audit vulns, lockfiles + `.nvmrc` + Dependabot; frontend `exceljs` pulls 2 High + 5 Moderate advisories |

**Weighted Readiness Arithmetic:**
`(8.7×0.12) + (8.7×0.14) + (8.7×0.10) + (7.0×0.12) + (7.0×0.08) + (9.7×0.05) + (7.0×0.06) + (7.0×0.07) + (7.0×0.08) + (9.7×0.05) + (7.0×0.05) + (9.0×0.03) + (9.0×0.03) + (9.0×0.02)`
`= 1.044 + 1.218 + 0.870 + 0.840 + 0.560 + 0.485 + 0.420 + 0.490 + 0.560 + 0.485 + 0.350 + 0.270 + 0.270 + 0.180 = 8.042` → **`8.0 / 10`** *(verdict still `NO-GO` because 6 hard gates FAIL and High operational blockers remain open)*.

---

## 4. Findings Register

*(Cross-references `/audit-output/audit-report.md` findings plus PRR operational/gate findings.)*

| ID | Dim | Sev | Title | Evidence | Launch Impact | Fix | Effort | Owner |
|---|---|---|---|---|---|---|---|---|
| **PRR-1** | D4, G7 | **High** | `bcrypt` cost-10 limits `0.1 vCPU` to ~`45–55` logins/min | `backend/utils/passwordHash.js:5`, `semaphore.js:119`, Docker `--cpus=0.1` (`1003–1795ms`/hash) | 150 concurrent logins in 60s exceed CPU, returning `503 Retry-After: 5` | Stagger logins 3–4 min pre-exam on Free OR upgrade Render Starter (`0.5 vCPU`), + re-run Docker `T4` | S / Infra | Infra / Owner |
| **PRR-2** | D7, D9 | **High** | Frontend ESLint fails `77` errors (`react-hooks/*`, unused) | `frontend/` `npm run lint` (`117 problems: 77 errors, 40 warnings`), `.github/workflows/security.yml:51` | CI pipeline fails every push; subtle hook/render regressions unblocked | Fix hook order/dependencies & unused imports (`[BLK-2]`) | M | Frontend |
| **PRR-3** | D2, D14, G4 | Medium | `exceljs@4.4.0` triggers 2 High / 5 Mod audit vulns | `frontend npm audit --omit=dev` (`unzipper <=0.12.4`), `.github/workflows/security.yml:50` | Browser doesn't execute Node `fs` Zip Slip, but CI `--audit-level=high` fails | Replace `exceljs` with browser-only reader/writer (`[BLK-1]`) | M | Frontend |
| **PRR-4** | D5, G6 | **High** | No tested DB backup script or restore drill (`T6`) | Repo scripts lack `mongodump`/restore; `T6: NOT RUN` | Accidental quiz delete or Atlas data loss has no tested recovery | Create dump/restore script + verify scratch restore (`[BLK-3]`) | S | Backend / Owner |
| **PRR-5** | D7, D8, G9, G12 | **High** | No rollback/incident runbook (`T7`) & unverified live monitors | Repo lacks `RUNBOOKS.md`; live UptimeRobot/log drain UNVERIFIED; `metricsTracker.js:47` reports `0` | Outage or bad release during live exam lacks step-by-step recovery or instant alert | Add `docs/RUNBOOKS.md`, rehearse `T7`, configure external monitor + alert drain, fix pool stat | S | SRE / Owner |
| **PRR-6** | D11, G10 | **High** | Minors' data lacks consent notice, deletion flow, minimal CSV | `frontend/src/pages/auth/StudentRegister.jsx`, `QuizResults.jsx:89-93`, no `DELETE /students/:id` | Non-compliance risk (e.g., DPDP Act 2023) & excess `mobileNo` in CSV | Add delete cascade, privacy notice, omit `mobileNo` in quiz CSV (`[BLK-6]`), verify legal reqs | M | Full-stack / Owner |
| **PRR-7** | D3, D4, G7 | Medium | Redundant `Student.findById` in `startQuizAttempt` / `submitQuiz` & no `POST /login` retry | `backend/controllers/submissionController.js:66,269`, `frontend/src/services/api.js:221-224` | Extra Atlas roundtrip per start/submit + sleeping server causes 1 manual login retry | Reuse `req.user.className` + allow 1 retry on cold `502`/`503` login | S | Full-stack |
| **PRR-8** | D1, D2 | Medium | Missing limiters on `/auth/refresh`, `/achievers`; dead `studentId` in `createAchiever` | `rateLimitMiddleware.js:51`, `achieverRoutes.js:21`, `achieverController.js:89` | Unthrottled refresh/achiever calls up to 120 rpm; passing `studentId` fails `.strict()` | Add limiters + `paginationQuerySchema` on `/quiz/all`, clean dead param | S | Backend |
| **PRR-9** | D3, D10 | Low | `localStorage.setItem` runs every 1s in `QuizAttempt`; `user-scalable=no`; `alert()` | `QuizAttempt.jsx:391,413,662,710`, `frontend/index.html:12` | Mobile synchronous JSON I/O every sec; zoom disabled; blocking dialogs | Debounce draft saves to 5s, remove `user-scalable=no`, replace `alert()` | S | Frontend |

---

## 5. Peak-Load Walkthrough (150 Students on 512 MB / 0.1 CPU)

1. **150 Logins in 60s (`2.5 req/s`):** Each login does `1` `Student.findOne` + `1` native `bcrypt` (`HASH_CONCURRENCY=1`, `~1.0–1.8s` wall time) + `RefreshToken.create`. On `0.1 vCPU`, ~`45–55` logins succeed inside 60s; once `HASH_QUEUE_MAX=20` fills (~22s queue wait), overflow requests fail fast with `503 Retry-After: 5`. **Memory stays safe (~`131.7 MB` vs `512 MB`)**; **`bcrypt` CPU quota breaks first**. *(After Phase 0: 3–4 min login stagger or Starter `0.5 vCPU` handles all 150 smoothly.)*
2. **150 Quiz Opens in 10s:** `authCache` (`5s`) avoids 150 repeated `Student.findById` checks; `getOrLoadQuizBundle` coalesces 150 concurrent reads via `singleFlight` into `1` DB read + pre-serialized response (`p95 498.8ms` verified at 46 reqs in Docker Run 5); `startQuizAttempt` creates 1 `Attempt` per student (`~3–4` Atlas ops, duplicate retry safe).
3. **150 Submissions in 30s (`5/s`):** `evaluateQuizAnswers` grades in memory using cached `answerKeyMap`, executes `Submission.create` (unique index `{ quizId, studentId }`, `E11000 -> 200`), `Attempt.save`, debounced `2s` cache invalidation, async `AuditLog.create`. `loadShed` **never sheds** `/submit`; client `api.js` retries up to 8x (~60s) with `Idempotency-Key`. *(Fixing `PRR-7` eliminates 150 redundant `Student.findById` queries on submit.)*
4. **Teacher Leaderboard Refresh (every 5s):** Indexed `$match -> $sort -> $limit -> $lookup` pipeline cached 15s (`SWR` + `ETag` `304`), `<2ms` on warm cache; rolling 5s `elMonitor` auto-clears lag spikes within 5s.

---

## 6. Required Practical Tests (`T1`–`T8`)

| Test | Status | Observed Output / Evidence |
|---|---|---|
| **T1** Prod boot + missing env fail-safe | **RUN (PASS)** | Running `import('./config/env.js')` with `NODE_ENV=production` & missing required vars exited cleanly: `T1_EXIT: 1 MSG: [FATAL CONFIG ERROR] Environment validation failed: - FRONTEND_URL: Invalid input: expected string, received undefined` |
| **T2** Route Role Matrix (`student` vs `teacher` vs `anon` vs owner) | **RUN (PASS)** | Route inspection + `task8-authorization.test.js` (`5/5` pass) + `task3-auth.test.js` (`6/6` pass): anon `401` on all protected routes & `/api/media`; student `403` on teacher routes (`/quiz/create`, `/quiz/:id` PUT/DELETE, `/teacher/*`, `/video/upload`, `/achievers` POST); teacher B gets `404` on teacher A's quiz/video/achiever/results/retake |
| **T3** Exam flow end-to-end | **RUN (PASS)** | `task4-exam-integrity.test.js` (`8/8` pass) + live Atlas smoke (`task-2688`): `GET /quiz/:id` hides `correctAnswer`; `POST /start 201`; `POST /submit 201`; duplicate `submit 200`; expired deadline rejected `400`; client `timeTaken`/`disqualified` ignored |
| **T4** Docker `0.1 CPU / 512 MB` load test | **PARTIAL (`Run 5` prior, `Run 6` BLOCKED)** | **Blocked right now:** `com.docker.service` stopped (`open //./pipe/dockerDesktopLinuxEngine`). **Prior Docker Run 5** (before `HASH_QUEUE_MAX=20` & rolling 5s EL window): `B_quiz_fetch` `0% err` (`p95 498.8ms`), `C_submit_burst` `0% err` (`p95 2506.9ms`), `A_login` (`23` OK, `42` `503`, `35` `network_err`), `D_leaderboard` (`1063` OK, `18` `429`, `1097` `503`), `peakRssMb: 131.7 MB`. Re-run required (`[BLK-4]`) |
| **T5** Failure drills (DB down + `SIGTERM`) | **RUN (PARTIAL PASS)** | With unreachable `MONGO_URI=10.255.255.1:27017` in `NODE_ENV=production`: `T5_HEALTHZ: 200 {"status":"ok","db":"connecting","bootMs":54}`, `T5_READYZ: 503 {"status":"not_ready","db":"connecting"}`, `T5_DB_DOWN_API: 503 retry-after: 5 {"message":"Database is connecting..."}`. *(Windows `child_process.kill('SIGTERM')` hard-kills without POSIX signal delivery; graceful `SIGTERM` handler in `server.js:208-242` runs on Linux/Render).* |
| **T6** Backup / restore drill | **NOT RUN** | Requires `mongodump` / `mongorestore` against Atlas + scratch DB: `mongodump --uri="$MONGO_URI" --archive=backup.gz --gzip` then `mongorestore --uri="$SCRATCH_URI" --archive=backup.gz --gzip` and compare document counts |
| **T7** Rollback drill | **NOT RUN** | Git history clean (`66eba16` <- `2fefb48` <- `4230dc3`, `autoIndex: false`); rehearse Render "Rollback to Previous Deploy" + Vercel "Promote" against Atlas DB and verify `/readyz 200` + student quiz fetch |
| **T8** Phone / 3G / mid-exam refresh smoke | **NOT RUN** | Test manually on Android Chrome + iOS Safari under Slow 3G DevTools: load login -> wait for `ColdStartBanner` -> start quiz -> answer 3 Qs -> refresh mid-timer -> verify server `expiresAt` resumes without duplicate attempt -> submit while offline briefly & restore -> verify `200`/`201` |

---

## 7. What Is Already Production-Grade (Do Not Break)

- Fail-safe env validation (`backend/config/env.js`), non-default teacher seeding (`utils/seedTeacher.js`), `15m` `HS256` JWTs + rotating SHA-256 `RefreshToken` reuse revocation (`utils/authSessionHelper.js`).
- Cross-site Origin + double-submit `X-CSRF-Token` (`middleware/csrfMiddleware.js`).
- Server-authoritative `Attempt` lifecycle, `(quizId, studentId)` unique indexes, idempotent `E11000 -> 200` submit, 8x client retry (`utils/quizAccessHelper.js`, `submissionController.js`, `frontend/src/services/api.js`).
- `sharp` 256x256 WebP avatar re-encoding with magic-byte checks + auth-gated CSP-sandboxed `/api/media`.
- `--max-old-space-size=300`, 3 bounded LRU buckets, 10s RSS watchdog, `loadShed` protecting critical routes, `308.15 kB` split React bundle (`vite build`).

---

## 8. Owner Confirmation Checklist (UNVERIFIED Host/Org Items)

| Item | Must Be Confirmed By Owner |
|---|---|
| Render Env Vars | `NODE_ENV=production`, `JWT_SECRET` (`>=48` chars, rotated), `MONGO_URI`, `FRONTEND_URL`, `METRICS_KEY`, `TRUST_PROXY_HOPS` (`1` or `2`), `BCRYPT_ROUNDS=10`, `HASH_CONCURRENCY=1`, `HASH_QUEUE_MAX=20` |
| Render Tier & Hours | Confirm whether keeping Free (`0.1 vCPU`, 750h/mo budget, external keep-alive during exam only) OR upgrading to Starter (`0.5 vCPU`) for exam launch |
| MongoDB Atlas | Network IP allow-list restricted, least-privilege DB user (`readWrite` scoped to DB), TLS only, `sync-indexes` executed, Atlas cluster tier & backup plan confirmed |
| Vercel Production | `VITE_API_URL` exact HTTPS API URL, CSP `connect-src`/`img-src` verified in live browser response headers, HTTPS DNS/TLS active |
| Monitoring & Alerts | External UptimeRobot / cron-job.org monitor active on `/healthz`; log drain + alert recipient email/WhatsApp configured |
| Legal & Minors' Privacy | Teacher/academy owner & legal counsel confirm consent text, age/guardian handling, and data retention policy under local law (e.g., DPDP Act 2023 in India) |

---

## 9. Staged Launch Plan & Exam-Day Runbook

- **Phase 0 (Blockers Today):** Run `[BLK-4]` Docker `T4`, `[BLK-3]` `mongodump`/`mongorestore` (`T6`), `[BLK-5]` rollback runbook (`T7`), `[BLK-7]` uptime monitor + alerts, `[BLK-2]` ESLint fixes (`frontend-ci`).
- **Phase 1 (Before Pilot):** `[BLK-1]` swap `exceljs` (`npm audit` clean), `[BLK-6]` student delete + privacy notice + omit `mobileNo` from CSV, `[PRR-7]`/`[PRR-8]` query reuse & route limiters. **Stage 1 Pilot Rollout:** Internal test (5 users) -> 1 small real class (15–30 students). *Stop/Rollback Trigger:* >2% failed submits, any lost answer, or `5xx` burst >10 in 5m.
- **Phase 2 (Before 150-Student Exam):** Run `T8` phone/3G/refresh smoke; finalize Render Starter (`0.5 vCPU`) or confirm 4-min pre-exam login window.
- **Exam-Day Mini Runbook:**
  - **T-60 min:** Enable keep-alive `/healthz` pinger (if Free tier); verify `/readyz 200` and `/api/internal/metrics`; take `mongodump` backup; verify quiz published & deadline/marks.
  - **T-0:** Watch metrics (`rssMb < 400`, `bcryptQueueLength`, `eventLoopDelayMs.p99`, restarts).
  - **Incident Actions:** DB slow -> wait for `503 Retry-After` recovery; high login queue -> advise students to wait 15s & retry; bad UI/API deploy -> trigger Vercel Promote / Render Rollback (`T7`).
  - **T+60 min:** Export results CSV/PDF; take post-exam `mongodump`; disable temporary free-tier pinger.

---

## 10. Rollback & Incident Contacts Template

- **API Rollback (Render):** Dashboard -> *Events / Deploys* -> select last healthy commit -> **Rollback to this deploy**; verify `/healthz` & `/readyz` return `200`. *(DB schemas must stay additive during exam week.)*
- **Frontend Rollback (Vercel):** *Deployments* -> select previous working deployment -> **Promote to Production**.
- **Contacts Template (Fill Before Pilot):**
  - *Primary Technical Owner:* `[Name / Phone / WhatsApp / Email]`
  - *Teacher / Exam Coordinator:* `[Name / Phone / WhatsApp]`
  - *Hosting Dashboards:* Render (`render.com`), Vercel (`vercel.com`), MongoDB Atlas (`cloud.mongodb.com`)
- **Accepted Risks Review:** Any remaining non-blocker risks (e.g., single-instance ephemeral cache reset on Render Free) reviewed monthly or when enrollment exceeds 150 students.
