# Karni Academy — Render Free Architecture & Operations Guide

## 1. Platform Constraints (Render Free + Atlas M0)

| Layer | Constraint | Code Safeguard |
|---|---|---|
| **Render Free Web Service** | **512 MB RAM**, **0.1 shared CPU**, single instance, ephemeral disk, 15-min idle sleep (~60s cold start), 750 free hours/month | `--max-old-space-size=300`, 3 bounded LRU caches (1 MB auth + 25 MB JSON + 20 MB media), 10s RSS watchdog (`400 MB` flush / `460 MB` restart), native `bcrypt` with semaphore concurrency cap (`2`), `compression` level `1`, single-flight + SWR, graceful `SIGTERM` drain, no cluster/PM2 |
| **MongoDB Atlas M0** | Shared CPU, limited concurrent sockets & ops/sec | `maxPoolSize=10`, `minPoolSize=1`, `bufferCommands=false`, `maxTimeMS=8000`, `autoIndex=false` in production, cached answer-key quiz bundle, debounced cache invalidation (`2s`), `$match -> $sort -> $limit -> $lookup` leaderboard aggregation |
| **Classroom Wi-Fi** | 50–150 students often share 1 public NAT IP | Global limiter (`120 req/min/IP`), expensive read limiters (`30 req/min`) keyed by `user.id` when authenticated, client start-window jitter (`0–1500 ms`), idempotent `Idempotency-Key` quiz submit retries (`200 OK` on duplicate/E11000) |

> **Why no PM2 / Node Cluster Mode?** At `0.1 CPU`, spawning multiple Node workers adds zero parallelism while multiplying baseline V8 heap (~65 MB per worker), triggering OOM crashes under bursts.

---

## 2. Environment Variables & Defaults

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `production` | Fail-safe production mode |
| `NODE_OPTIONS` | `--max-old-space-size=300` | Caps V8 heap so native Buffers / `sharp` / driver stay within 512 MB |
| `UV_THREADPOOL_SIZE` | `4` | Libuv thread pool for native `bcrypt` & DNS (do not raise on 0.1 CPU) |
| `MONGO_MAX_POOL_SIZE` / `MONGO_MIN_POOL_SIZE` | `10` / `1` | Bounds socket RAM and Atlas M0 connections |
| `BCRYPT_ROUNDS` | `10` | Bcrypt work factor (`10–12`; keep `10–11` on 0.1 CPU) |
| `HASH_CONCURRENCY` / `HASH_QUEUE_MAX` | `2` / `100` | Async semaphore limits for `bcrypt`; rejects excess with `503 Retry-After: 5` |
| `COMPRESSION_LEVEL` | `1` | Fast gzip (`0` disables; binary images/videos skipped) |
| `AVATAR_BODY_LIMIT` | `3mb` | Body parser cap ONLY on profile/achiever image routes (`100kb` globally) |
| `MEM_SOFT_LIMIT_MB` / `MEM_HARD_LIMIT_MB` | `400` / `460` | RSS soft cache flush vs graceful restart before Render OOM kill |
| `MAX_INFLIGHT` | `60` | Sheds non-critical traffic with `503 Retry-After: 3` above threshold |
| `EL_SHED_P99_MS` | `250` | Event-loop p99 lag threshold triggering 50% probabilistic shedding of `LOW` routes |
| `ROUTE_TIMEOUT_MS` | `15000` | Default per-route timeout (`POST /api/quiz/:id/submit` uses `25000`) |
| `GLOBAL_RPM_LIMIT` | `120` | Global `/api` requests per minute per IP |
| `SLOW_REQUEST_MS` | `750` | Threshold above which slow 2xx requests are logged even at `LOG_LEVEL=warn` |
| `LOG_LEVEL` | `warn` *(prod)* | Suppresses routine 2xx HTTP logs on 0.1 CPU |
| `METRICS_KEY` | *(unset = disabled)* | Secret header `x-metrics-key` for `GET /api/internal/metrics` |

---

## 3. What Resets on Restart / Spin-Down

- All in-memory caches (`authCache`, `responseCache`, `mediaCache`, O(1) prefix version counters).
- Rate-limit counters (`express-rate-limit` in-memory store).
- Debounced invalidation timers & in-flight `singleFlight` promises.
- **Persistent state NEVER kept solely in RAM:** Users, Quizzes, Attempts, Submissions, RefreshTokens, and AuditLogs live in MongoDB; in-progress student answers + `Idempotency-Key` live in browser `localStorage` until submission succeeds.

---

## 4. Load-Shedding Priority Map (`config/routePriority.js`)

- **CRITICAL (Never Shed):** `/healthz`, `/readyz`, `/`, `/api/internal/metrics`, `POST /api/quiz/:id/submit`, `POST /api/quiz/:id/start`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `GET /api/auth/csrf`.
- **LOW (First Shed at 50% when `p99 > 250ms` or `RSS > 400 MB`):** `/api/submissions/leaderboard`, `/api/achievers`, `/api/video`, `/api/teacher/students`, `/api/teacher/dashboard-stats`, `/api/media`.
- **NORMAL:** All other routes (protected up to `MAX_INFLIGHT = 60`).

---

## 5. Reading `/api/internal/metrics`

```bash
curl -H "x-metrics-key: $METRICS_KEY" https://your-api.onrender.com/api/internal/metrics
```
Watch:
- `rssMb`: Healthy `< 350 MB`; `> 400 MB` triggers cache flush; `> 460 MB` triggers clean restart.
- `eventLoopDelayMs.p99`: Healthy `< 100 ms`; `> 250 ms` triggers low-priority load shedding.
- `bcryptQueueLength`: Spikes during student login storms; `>= 100` returns fast `503 Retry-After: 5`.
- `mongoosePool.readyState`: `1` = connected.

---

## 6. Exam-Day Checklist (15-Minute Sleep Mitigation)

> ⚠️ **Render Free Hours Warning:** 1 web service running 24/7 uses ~744 hours/month out of Render's 750 free hours. Do **not** run a 24/7 external pinger alongside other free services or you will exhaust monthly hours (and check Render's current terms). Enable external keep-alive pings **only during scheduled exam windows** — never rely on in-app self-pings (a sleeping process cannot wake itself).

1. **30 minutes before exam:** Enable an external monitor (UptimeRobot / cron-job.org) to `GET https://<service>.onrender.com/healthz` every **5–10 minutes** for the exam window.
2. **15 minutes before exam:** Open the student login page once yourself to trigger warm-up (`GET /healthz`) and verify `/readyz` returns `{"status":"ready"}`.
3. **During exam:** Monitor `/api/internal/metrics` (`rssMb`, `eventLoopDelayMs.p99`, `bcryptQueueLength`).
4. **After exam:** Disable the external monitor to conserve your 750 free hours/month.

---

## 7. Long-Term Storage Note & When to Upgrade

- **Avatars:** Currently stored as `sharp`-re-encoded `<= 100 KB` WebP data URLs in MongoDB and bounded `<= 20 MB` in RAM cache. Long-term, move avatars to Cloudinary or S3-compatible object storage with signed uploads and CDN delivery.
- **When to upgrade off Render Free:**
  1. **Paid Render Instance (Starter+):** Upgrade if `eventLoopDelayMs.p99 > 250 ms` under normal class load or if zero cold starts are required every day.
  2. **Shared Redis (Render Key Value):** Required *before* running `> 1` API instance so cache invalidation (`delByPrefix`) and rate-limit stores stay synchronized across instances.
  3. **Edge CDN & Split Workloads:** Serve public assets via Vercel CDN (`/assets/*` immutable caching configured) and separate heavy teacher report/export traffic from student exam bursts as enrollment grows.
