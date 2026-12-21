# Karni Academy — Launch Blockers (`NO-GO -> GO`)

Only items that currently block `G4`, `G6`, `G7`, `G9`, `G10`, `G12`, or CI/exam-day safety are listed here.

---

### [BLK-1] Fix Frontend Dependency High Advisories (`G4` FAIL)
- **Reason:** `npm --prefix frontend audit --omit=dev` reports **2 High (`unzipper <=0.12.4` via `exceljs@4.4.0`) + 5 Moderate** advisories, failing `.github/workflows/security.yml:50` (`--audit-level=high`).
- **Steps:**
  1. Replace `exceljs@4.4.0` in `frontend/package.json` & `frontend/src/pages/teacher/QuizEditor.jsx` with browser-only packages (`read-excel-file` + `write-excel-file`) that have zero Node `fs` archive dependencies.
  2. Retain `.xlsx` magic-byte header validation, 2 MB / 500 row / 20 col caps, and `importedMcqQuestionSchema` validation.
- **Acceptance Test:** `npm --prefix frontend audit --omit=dev --audit-level=high` exits `0`; template download and bulk question `.xlsx` upload work in UI.
- **Effort:** M (~2 hours)

### [BLK-2] Fix Frontend ESLint Errors Failing CI (`D7`, `D9` High)
- **Reason:** `npm --prefix frontend run lint` currently fails with **77 errors** (`react-hooks/set-state-in-effect`, `react-hooks/immutability`, `no-unused-vars`), breaking `frontend-ci` on every push.
- **Steps:**
  1. Move `fetch*` async handlers above `useEffect` (wrapping with `useCallback`) across `StudentDashboard`, `TeacherDashboard`, `TeacherStudents`, `TeacherVideos`, `QuizResults`, `StudentSubmissions`, `Scoreboard`.
  2. Refactor effect `setState` in `AchieverModal.jsx` and `ProfileImageModal.jsx` to reset via parent `key` or event handlers.
  3. Clean unused React/icon imports and dead `err` variables.
- **Acceptance Test:** `npm --prefix frontend run lint` exits `0` (`0` errors).
- **Effort:** M (~2–3 hours)

### [BLK-3] Tested MongoDB Backup & Restore Procedure (`G6` FAIL)
- **Reason:** No backup/restore script or tested `mongodump` / `mongorestore` drill (`T6`) exists, and MongoDB Atlas M0 free tier lacks continuous point-in-time recovery.
- **Steps:**
  1. Add `backend/scripts/backup-db.ps1` (or `.sh`) running `mongodump --uri="$MONGO_URI" --archive=backup-$(date).gz --gzip`.
  2. Execute a real restore drill (`T6`) into a temporary scratch DB using `mongorestore --nsFrom=... --nsTo=...` and verify document counts across `students`, `quizzes`, `attempts`, `submissions`.
  3. Document the schedule (automated pre-exam & post-exam backup) in `docs/RUNBOOKS.md`.
- **Acceptance Test:** Documented restore output showing identical collection counts on scratch DB before launch.
- **Effort:** S (~1 hour)

### [BLK-4] Resolve 150-Student Peak Login Bottleneck on 0.1 vCPU & Run Docker T4 Re-Check (`G7` FAIL)
- **Reason:** Measured `--cpus=0.1` `bcrypt` cost-10 takes **`1.0–1.8s` per compare** (`~0.85 logins/sec`), so 150 students logging in within 60 seconds overflows `HASH_QUEUE_MAX=20` with `503 Retry-After: 5`. Also post-fix Docker Run 6 could not run (`com.docker.service` stopped).
- **Steps:**
  1. **Choose mitigation before exam day:**
     - **Option A (Recommended for real exams):** Upgrade Render API from Free (`0.1 vCPU`) to Starter (`0.5 vCPU`), eliminating 15-min idle sleep and lifting cost-10 `bcrypt` capacity to `240+` logins/min.
     - **Option B (Free tier only):** Enforce a **3–4 minute pre-exam login window** in student instructions + allow 1 automatic `POST /login` retry in `frontend/src/services/api.js` on `502`/`503`/timeout.
  2. Start Docker Desktop on Windows and re-run `karni-backend-loadtest` (`T4` Scenarios A–D) into `docs/perf/after.md` confirming `network_err === 0` and clean `<500ms` cached leaderboard reads after 5s EL window reset.
- **Acceptance Test:** Post-fix `T4` Docker run passes `B` (`p95 < 2s`), `C` (`0` lost/duplicate submissions), `D` (`p95 < 500ms`, `503 < 5%`), `processDied: false`, `peakRssMb < 400`, and `A` stays clean under chosen plan/window.
- **Effort:** S (~1 hour + optional Render Starter upgrade)

### [BLK-5] Rollback Runbook & Rehearsed Drill (`G9` FAIL)
- **Reason:** No documented or rehearsed rollback procedure (`T7`) exists if a bad deployment breaks an active exam.
- **Steps:**
  1. Add `docs/RUNBOOKS.md` covering Render Dashboard one-click previous deploy rollback, Vercel `Promote` previous production deployment, and DB forward-compatibility rules (never drop/rename fields during exam week).
  2. Run `T7` on staging/preview commit before pilot to verify app boot against existing Atlas DB schema.
- **Acceptance Test:** Rehearsed rollback documented with timestamps and `/healthz` + `/readyz` checks passing.
- **Effort:** S (~45 min)

### [BLK-6] Minors' Privacy Notice, Consent & Account Deletion Cascade (`G10` FAIL)
- **Reason:** Platform stores minor students' PII (`name`, `cardNo`/`rollNo`, `mobileNo`, `profilePicUrl`, exam results) without a privacy notice/consent check on registration (`StudentRegister.jsx`), without a deletion API/UI (`DELETE /api/teacher/students/:id`), and exports `mobileNo` in `QuizResults.jsx:89-93`.
- **Steps:**
  1. Add teacher `DELETE /api/teacher/students/:id` endpoint (cascading `Student`, `Submission`, `Attempt`, `RefreshToken`, unlinking `Achiever`, flushing caches, recording `AuditLog`) + UI button in `TeacherStudents.jsx`.
  2. Add plain-language data privacy / parental-or-guardian notice checkbox in `StudentRegister.jsx` (and have school/academy owner verify compliance with legal counsel, e.g., India DPDP Act 2023).
  3. Omit `mobileNo` from default quiz-results CSV in `QuizResults.jsx`.
- **Acceptance Test:** `DELETE /api/teacher/students/:id` cascades cleanly in Vitest; CSV results contain name, rollNo, score, time only.
- **Effort:** M (~2 hours)

### [BLK-7] External Uptime Monitor, Alerting Path & Incident Runbook (`G12` FAIL)
- **Reason:** Code exposes `/healthz` & `/api/internal/metrics`, **but no live external monitor (`UptimeRobot` / `cron-job.org`) or log-drain alert webhook is verified (`UNVERIFIED`)**, and `getMongoosePoolStats()` reports `totalConnections: 0` on Docker.
- **Steps:**
  1. Configure UptimeRobot / cron-job.org on `https://<render-api>/healthz` (5–10 min interval during exam windows ONLY on free tier; always-on if Starter) with email/WhatsApp/Slack alerts.
  2. Connect Render logs to a free log drain (BetterStack/Logtail) triggering alerts on 401/429/5xx spikes per `docs/security-checklist.md`.
  3. Fix `metricsTracker.getMongoosePoolStats()` to count active connections accurately without relying on removed Mongoose internal properties.
- **Acceptance Test:** Simulated `/healthz` failure triggers alert email within 5 min; `/api/internal/metrics` reports non-zero pool connections under active Atlas load.
- **Effort:** S (~1 hour)
