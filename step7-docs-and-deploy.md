# Step 7: Docker, VPS Deployment, Local Setup & App Documentation

## Objective
Package the application for reproducible production deployment (Docker & Linux VPS), and write clear, complete documentation covering local development, deployment, SQLite backups, application architecture, and the **future PIN-protection upscale blueprint**.

## Prerequisites
- Step 6 completed and verified.

## Deliverables to Create

### 1. Containerization Files
- **`Dockerfile`** (multi-stage build using official `oven/bun` image):
  - Stage 1 (`builder`): install dependencies, build React Vite client (`bun run build`).
  - Stage 2 (`runner`): lean Bun image, copy `server/`, `shared/`, `drizzle/`, `dist/client/`, `package.json`, production dependencies, create `/app/data` directory, expose `3000`, define `HEALTHCHECK` hitting `/api/health`, run `bun server/index.ts`.
- **`.dockerignore`**: exclude `node_modules`, `data/*.db*`, `.git`, `.env`, `dist`.
- **`docker-compose.yml`**:
  - Single service (`workout-app`)
  - Restart policy `unless-stopped`
  - Bind/named volume mounting `./data:/app/data` (critical so SQLite persists across rebuilds)
  - Environment variables loaded from `.env` (`PORT=3000`, `DATABASE_PATH=/app/data/workout.db`, `APP_PIN=`, `AUTH_SECRET=`).

### 2. `README.md` (Quickstart & Local Dev Guide)
Include:
- Project overview & feature summary
- Tech stack summary
- **Local Installation & Development:**
  - Prerequisites (Bun)
  - `git clone`, `cp .env.example .env`, `bun install`, `bun run db:migrate`, `bun run db:seed`, `bun run dev`
  - Useful scripts table (`dev`, `build`, `start`, `typecheck`, `db:migrate`, `db:seed`)
- Accessing on mobile over local Wi-Fi (`bunx vite --host` / LAN IP instructions for testing on phone)

### 3. `docs/DEPLOYMENT.md` (Docker & VPS Production Guide)
Include concrete, copy-pasteable commands for:
1. **Docker Compose Deployment:** build, start, view logs, update without losing SQLite data.
2. **VPS Deployment (Ubuntu/Debian Linux):**
   - Running behind **Caddy** (automatic HTTPS via Let's Encrypt — recommended) AND **Nginx + Certbot** config examples.
   - Running via **Cloudflare Tunnel** (optional zero-open-port home server / VPS setup).
   - Running natively with `systemd` (non-Docker option using Bun directly).
3. **SQLite Backup & Restore Strategy:**
   - Safe online backup command using SQLite `.backup` (safe under WAL mode) + sample daily `cron` job with 14-day retention.
   - Restore steps.

### 4. `docs/APP_DOCS.md` (Application & Architecture Documentation)
Include:
- High-level architecture diagram (ASCII/Mermaid): Browser/PWA ↔ Hono API on Bun ↔ `bun:sqlite` (Drizzle ORM).
- Database schema overview (all 6 tables + key relationships).
- Complete REST API reference table (`Method`, `Endpoint`, `Description`).
- Exercise catalog summary (54 exercises across Legs, Abs, Upper Body, Back; `trackingType` rules; Volume calculation formula `weightKg * reps`).
- Timer & Web Audio architecture notes (why timestamp-based timers + Wake Lock are used).

### 5. `docs/SECURITY_PIN_UPSCALE.md` (Future PIN-Protection Upscale Guide)
Write a complete, actionable blueprint for upgrading from single-user mode to PIN-protected mode whenever the user decides to expose the app publicly:
1. **Option 1 — Quick Zero-Code Protection (Immediate):**
   - Caddy `basic_auth`, Nginx HTTP Basic Auth, or Cloudflare Zero Trust Access policy in front of the app.
2. **Option 2 — Built-in App PIN Lock (Native Upscale Architecture):**
   - Environment config: `APP_PIN_HASH` (generated via `bun -e 'console.log(await Bun.password.hash("123456"))'` using Argon2id) and `AUTH_SECRET` (32-byte random hex).
   - How to activate `server/middleware/auth.ts`:
     - Verify signed `HttpOnly; Secure; SameSite=Strict` cookie (`workout_session`, e.g., 30-day rolling expiry).
     - Return `401 Unauthorized` when cookie is missing/invalid.
   - Endpoints to add (`server/routes/auth.ts`):
     - `POST /api/auth/unlock` — verifies PIN via `Bun.password.verify`, sets signed cookie, enforces in-memory brute-force rate limiting (e.g., max 5 failed attempts → 15-minute cooldown per IP).
     - `POST /api/auth/lock` — clears session cookie.
     - `GET /api/auth/status` — returns `{ protected: boolean, authenticated: boolean }`.
   - Frontend additions:
     - Mobile-friendly 4–6 digit numeric PIN keypad (`PinLockScreen.tsx`).
     - Wire the existing `401` interceptor stub in `client/src/lib/api.ts` to trigger the lock screen.
   - Migration checklist so existing SQLite workout data remains 100% intact when enabling PIN protection.

## Verification & Acceptance Criteria
- [ ] `docker build -t workout-app .` succeeds cleanly (if Docker is available in the environment; otherwise validate Dockerfile syntax and run production bundle locally via `bun run build && NODE_ENV=production bun server/index.ts`).
- [ ] Production server serves both UI (`/`, `/stats`) and API (`/api/health`, `/api/routines`, `/api/stats/summary`) on port `3000`.
- [ ] All 4 documentation files (`README.md`, `docs/DEPLOYMENT.md`, `docs/APP_DOCS.md`, `docs/SECURITY_PIN_UPSCALE.md`) exist, are accurate to the actual codebase, and contain no placeholder TODOs.
- [ ] `bun run typecheck && bun run build` passes with 0 errors.

## Final Handoff
Mark Step 7 complete in `PROGRESS.md`, make the final commit, and send the **Final Project Complete** report (with local run command, Docker command, and doc file links) to the **Telegram gateway**.