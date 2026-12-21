# Karni Academy

Full-stack exam, video lecture, and scoreboard platform built with Node.js (Express 4 + Mongoose) and React 19 (Vite).

## Project Structure

- `backend/` — Express REST API, MongoDB models, server-authoritative exam engine, authentication & audit logging
- `frontend/` — React 19 + Vite + Tailwind CSS SPA

## Local Development

1. Copy environment templates:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
2. Set `NODE_ENV=development`, a valid `MONGO_URI`, `FRONTEND_URL=http://localhost:5173`, and a strong `JWT_SECRET` (>= 32 characters) in `backend/.env`.
3. Install dependencies and run tests/dev servers:
   ```bash
   cd backend && npm ci && npm test && npm run dev
   cd frontend && npm ci && npm run lint && npm run dev
   ```

## Reverse Proxy Configuration (`TRUST_PROXY_HOPS`)

Express uses `app.set('trust proxy', TRUST_PROXY_HOPS)` so `req.ip` (used for rate limiting and `AuditLog`) identifies the real client IP without trusting spoofable `x-forwarded-for` headers blindly.
- **Direct Render deployment (1 proxy hop)**: `TRUST_PROXY_HOPS=1`
- **Cloudflare + Render (2 proxy hops)**: `TRUST_PROXY_HOPS=2`

Always match `TRUST_PROXY_HOPS` to your hosting topology.

## Production Checklist

Before deploying or updating production:

- [ ] **`NODE_ENV=production`** set on backend host (enforces fail-safe cookies, `autoIndex: false`, and strict CORS).
- [ ] **Strong `JWT_SECRET`**: generate at least 48 random bytes (`openssl rand -base64 48`); never commit or reuse dev secrets.
- [ ] **Unique Teacher Password**: change any seeded password immediately; if bootstrapping with `DEFAULT_TEACHER_USERNAME` / `DEFAULT_TEACHER_PASSWORD`, use a unique `>= 12`-character secret.
- [ ] **Allowed Origins (`FRONTEND_URL`)**: set exact `https://` origin(s) comma-separated without trailing slashes (or set `SAME_ORIGIN_PROXY=true` if proxying `/api` under the same domain for `SameSite=Strict` cookies).
- [ ] **MongoDB Atlas Security**: enable IP allow-list (or private peering), use a least-privilege DB user scoped to the app database, enforce TLS only, and verify automated backups are enabled.
- [ ] **Sync MongoDB Indexes**: run `npm --prefix backend run sync-indexes` during deployment since `autoIndex` is disabled in production.
- [ ] **Clean Secrets & Scanning**: enable GitHub Secret Scanning & Push Protection; rotate any secret (`JWT_SECRET`, `MONGO_URI`, passwords) that was ever committed to git history (`SECURITY.md`).
- [ ] **CSP Origin Check**: verify `connect-src` / `img-src` in `frontend/vercel.json` matches your exact production API origin.
- [ ] **Monitoring**: configure alerts on structured Pino JSON logs and `AuditLog` spikes per `docs/security-checklist.md`.
