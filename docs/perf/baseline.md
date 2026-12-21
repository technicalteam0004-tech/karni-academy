# Performance Baseline (Task 0)

## Target Environment Constraints (Render Free Tier Equivalent)
- CPU: `--cpus=0.1`
- Memory: `--memory=512m`
- Heap limit: `NODE_OPTIONS=--max-old-space-size=300`
- Database: MongoDB Atlas M0 Free Tier

## Execution Status

**Pending container execution (Docker Desktop daemon not running on host during Task 0 setup).**

To enforce the Task 0 requirement (*never benchmark without `--cpus=0.1 --memory=512m`*), baseline scenarios **A–E** must be run inside Docker Desktop with `Dockerfile.loadtest`.

### How to Execute Baseline A–E

1. Start **Docker Desktop** on Windows and ensure `backend/.env` contains `MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL=http://localhost:5173`, and `METRICS_KEY=<random-key>`.
2. Build and start the Render-free container:
   ```bash
   docker build -f backend/Dockerfile.loadtest -t karni-backend-loadtest backend
   docker run --rm --cpus=0.1 --memory=512m -p 5000:5000 -e NODE_OPTIONS=--max-old-space-size=300 -e NODE_ENV=production --env-file backend/.env karni-backend-loadtest
   ```
3. In another terminal, seed the test quiz & 100 student accounts and execute scenarios A–E:
   ```bash
   npm --prefix backend run loadtest:seed
   METRICS_KEY=<random-key> npm --prefix backend run loadtest
   ```
   *(Or with `k6`: `k6 run -e BASE_URL=http://127.0.0.1:5000 -e QUIZ_ID=<id> backend/scripts/loadtest/k6-scenarios.js`)*

## Baseline Table (Fill from `run-loadtest.mjs` / `k6` output)

| Scenario | p50 ms | p95 ms | p99 ms | Error Rate % | Peak RSS MB | Max Event-Loop Lag ms | Process Died? |
|---|---:|---:|---:|---:|---:|---:|---|
| A. 100 logins in 60s | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* |
| B. 100 quiz/all + quiz/:id in 10s | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* |
| C. 100 submits + 10 dupes + 5 retries in 30s | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* |
| D. 20 req/s leaderboard + results (2m) | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* |
| E. Soak repeat after 10m idle | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* | *pending* |
