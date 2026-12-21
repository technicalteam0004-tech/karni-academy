# Performance Verification & Render-Free Scaling Report (Task 10)

## Container Benchmark Status

As noted in [baseline.md](file:///c:/komal/Karni-Academy/docs/perf/baseline.md), **Docker Desktop is not running on this Windows host** (`//./pipe/dockerDesktopLinuxEngine` unavailable) and `k6` is not installed globally. Per Task 0 & Task 10 constraints (*never publish unthrottled laptop numbers as Render-free container benchmarks*), live `0.1 CPU / 512 MB` scenarios **A–E** and the **300-user overload test** await starting Docker Desktop and running:

```powershell
docker build -f backend/Dockerfile.loadtest -t karni-backend-loadtest backend
docker run --rm --cpus=0.1 --memory=512m -p 5000:5000 -e NODE_OPTIONS=--max-old-space-size=300 -e NODE_ENV=production --env-file backend/.env karni-backend-loadtest
npm --prefix backend run loadtest:seed
$env:METRICS_KEY="<key>"; npm --prefix backend run loadtest
```

## Directly Measured Build & Code-Level Improvements

| Metric / Area | Before | After | Source / Verification |
|---|---:|---:|---|
| **Frontend main entry JS bundle (`vite build`)** | `1,979.23 kB` (`562.79 kB` gzip) monolith | **`308.15 kB` (`101.33 kB` gzip)** (`exceljs` `927.21 kB` & `jspdf` `399.20 kB` + routes split on-demand) | `npm --prefix frontend run build` |
| **Dashboard API calls on mount** | Student: `2` (`/quiz/all`, `/video/all`), Teacher: `3` (`/quiz/all`, `/teacher/dashboard-stats`, `/achievers`) | **1** (`GET /api/student/home`, `GET /api/teacher/home`) | [homeController.js](file:///c:/komal/Karni-Academy/backend/controllers/homeController.js), dashboards |
| **Password hashing runtime** | Pure-JS `bcryptjs` cost 12 blocking main event loop | Native C++ `bcrypt` (libuv thread pool, default cost `10`) + bounded `AsyncSemaphore(2, 100)` returning `503 Retry-After: 5` | [passwordHash.js](file:///c:/komal/Karni-Academy/backend/utils/passwordHash.js), [task10-render-scaling.test.js](file:///c:/komal/Karni-Academy/backend/tests/task10-render-scaling.test.js) |
| **Cache prefix invalidation** | O(N) loop over every `Map` key on every submission | **O(1)** version counter bump (`delByPrefix`) + 2s debounced invalidation + 3 bounded LRU buckets (1 MB + 25 MB + 20 MB) | [cache.js](file:///c:/komal/Karni-Academy/backend/utils/cache.js), [task10-render-scaling.test.js](file:///c:/komal/Karni-Academy/backend/tests/task10-render-scaling.test.js) |
| **Duplicate / retry quiz submissions** | `findOne` + `create` (extra DB read + `409` on retry) | Single `Submission.create` protected by unique index + `Idempotency-Key` -> **HTTP `200` (`idempotent: true`)** | [submissionController.js](file:///c:/komal/Karni-Academy/backend/controllers/submissionController.js), [task4-exam-integrity.test.js](file:///c:/komal/Karni-Academy/backend/tests/task4-exam-integrity.test.js) |
| **Leaderboard query** | Unpaginated `.find().populate().sort()` | Indexed `$match -> $sort -> $limit -> $lookup -> $project` + 15s single-flight pre-serialized JSON (`ETag` + `304`) | [submissionController.js](file:///c:/komal/Karni-Academy/backend/controllers/submissionController.js), [task6-media-privacy.test.js](file:///c:/komal/Karni-Academy/backend/tests/task6-media-privacy.test.js) |
| **Container heap / Mongo pool** | Unbounded heap; `minPoolSize=5, maxPoolSize=20`; `process.exit(1)` on DB cold fail | `--max-old-space-size=300`, RSS watchdog (`400/460 MB`), `minPoolSize=1, maxPoolSize=10`, `bufferCommands=false`, non-blocking backoff retry, `SIGTERM` drain | [render.yaml](file:///c:/komal/Karni-Academy/render.yaml), [db.js](file:///c:/komal/Karni-Academy/backend/config/db.js), [server.js](file:///c:/komal/Karni-Academy/backend/server.js) |
