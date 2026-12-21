# Karni Academy — Go-Live & Exam-Day Tick-Box Checklist

Use this checklist on **Pilot / Launch Day** and before every major scheduled exam.

---

## A. Pre-Launch Owner Config & Security Confirmation
- [ ] **Render Env Vars Verified:** `NODE_ENV=production`, `JWT_SECRET` (>=48 random bytes, not dev secret), `MONGO_URI` (Atlas SRV, least-privilege `readWrite` DB user), `FRONTEND_URL` (exact `https://...` origin, no trailing slash), `METRICS_KEY` (strong secret), `TRUST_PROXY_HOPS` (`1` direct Render / `2` Cloudflare+Render), `ALLOW_BEARER_AUTH=false`, `BCRYPT_ROUNDS=10`, `HASH_CONCURRENCY=1`, `HASH_QUEUE_MAX=20`.
- [ ] **Default Teacher Account Secured:** `DEFAULT_TEACHER_USERNAME` / `DEFAULT_TEACHER_PASSWORD` (>=12 strong random chars) rotated after seed, and unused seed env vars cleared if not needed.
- [ ] **MongoDB Atlas Hardened:** Network IP allow-list restricted (no wide-open `0.0.0.0/0` unless Render outbound IPs require peered/allowed list), TLS enforced, `npm --prefix backend run sync-indexes` executed after deploy.
- [ ] **Vercel Production Verified:** `VITE_API_URL` points to exact `https://` Render API; `frontend/vercel.json` `connect-src` / `img-src` pinned cleanly; HSTS / CSP / `X-Frame-Options: DENY` headers confirmed in browser DevTools.
- [ ] **CI & Blockers Clear:** `npm --prefix backend test` (68/68), `npm --prefix frontend run lint` (0 errors), `npm --prefix frontend audit --omit=dev --audit-level=high` (0 high/critical), `npm --prefix frontend run build` pass cleanly.
- [ ] **Minors' Privacy & Policy Ready:** Registration privacy notice visible, student deletion cascade tested, legal/parental consent reviewed for local jurisdiction (e.g., DPDP Act 2023 if in India).

---

## B. Backups, Monitoring & Rollback Ready
- [ ] **Fresh Pre-Launch Backup:** `mongodump` archive taken and verified restorable (`T6`) to a scratch DB within the last 24 hours.
- [ ] **External Uptime Monitor Armed:** UptimeRobot / cron-job.org pinging `GET https://<api>/healthz` every 5 min with owner email/WhatsApp alert enabled.
- [ ] **Log Alerting Connected:** Log drain receiving Pino JSON logs and alerting on `5xx`, `429` spike, or `Auth` failure spikes.
- [ ] **Rollback Prepared:** Previous stable Render deployment ID and Vercel deployment URL noted; teacher/admin knows one-click rollback / `vercel promote`.

---

## C. T-60 Min Before Scheduled Exam
- [ ] Enable external `/healthz` monitor (essential if still on Render Free 15-min sleep tier; check monthly 750-hr budget).
- [ ] Open `https://<frontend>/student/login` once on mobile/desktop to verify UI loads & `/healthz` + `/readyz` return `200` (`{"status":"ready"}`).
- [ ] Check live metrics: `curl -H "x-metrics-key: $METRICS_KEY" https://<api>/api/internal/metrics` (`rssMb < 250`, `eventLoopDelayMs.p99 < 100`, `mongoosePool.readyState === 1`).
- [ ] Confirm quiz is **Published**, `classGroup` is correct, `deadline` timezone matches local IST/school schedule, and answer key / marks / negative marks were previewed by teacher.
- [ ] Take quick pre-exam `mongodump` snapshot.

---

## D. Student & Teacher Comms (Before T-0)
- [ ] Send exam link to students and instruct them to **log in 5 minutes early** (staggers `bcrypt` login load if on `0.1 vCPU`).
- [ ] Remind students: stay on the exam tab (switches/overlays count toward auto-disqualification after `QUIZ_MAX_VIOLATIONS` = 3), do not panic if "Saving your answers..." retries briefly on slow mobile data.
- [ ] Share emergency support contact (teacher / coordinator phone or WhatsApp) in case a student needs password reset or `Allow Retake`.

---

## E. T-0 to T+60 During & After Exam
- [ ] Watch `/api/internal/metrics` every 5–10 min during login + submission bursts (`rssMb < 400`, `bcryptQueueLength`, `uptimeSeconds` staying monotonic without unexpected restarts).
- [ ] If any student reports accidental tab-switch lock or dropped session, verify in Teacher Results whether submission arrived before clicking `Allow Retake`.
- [ ] **T+60 Post-Exam:** Export CSV results + backup DB (`mongodump`); turn off temporary free-tier exam-window pinger if conserving 750 monthly Render hours.
