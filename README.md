# Workout Tracker & Planner

A mobile-first, HEVY-style workout tracker you host yourself. Plan routines from a
54-exercise library, run a workout with zero-drift timers and audio cues, then review
weekly volume, a workout calendar and full history. Single user by default — no login
wall, no cloud, no tracking. Your data lives in one SQLite file you can back up.

## Features

- **Routine builder** — 4 preset routines (Legs, Upper Body, Back, Abs) plus custom
  routines with per-exercise sets, reps-or-seconds and rest targets; reorder manually
  or one-tap "Easy → Hard".
- **Exercise library** — 54 seeded exercises across Legs (19), Abs (11), Upper Body (19)
  and Back (5), each ranked Easy / Medium / Hard with a dumbbell-or-bodyweight tag.
- **Exercise Mode** — set-by-set logging with a `Previous` column from your last
  completed session, wall-clock elapsed and rest timers, `-15s / +15s / pause / skip`,
  Web Audio cues (no MP3 files), screen wake lock, autosave + resume after a refresh.
- **Stats** — This Week / This Month / All Time totals (workouts, duration, volume,
  reps), a 7-day strip, a month calendar with tracked days, and paginated history with
  per-workout set breakdown and log deletion.
- **PWA** — installable to the home screen, offline shell caching, iOS safe-area aware.
- **Backups** — one-tap JSON export (`/api/export`) and documented SQLite backup/restore.

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime / package manager | Bun (`bun install`, `bun run`, `bunx`) |
| Server | Hono on Bun (`Bun.serve`) |
| Database | `bun:sqlite` + Drizzle ORM (WAL, foreign keys on) |
| Client | React 19 + TypeScript + Vite + Tailwind CSS v4 + `lucide-react` |
| Validation | zod (request payloads and env config) |

Single-port production parity: in production Hono serves `/api/*` **and** the compiled
React SPA from `dist/client` with an `index.html` fallback.

## Local installation & development

Prerequisites: [Bun](https://bun.sh) 1.4+ (`bun --version`).

```bash
git clone <your-repo-url> workout-app
cd workout-app
cp .env.example .env          # PORT=3000, DATABASE_PATH=./data/workout.db
bun install
bun run db:migrate             # creates data/workout.db and applies migrations
bun run db:seed                # 54 exercises + 4 preset routines (idempotent)
bun run dev                    # server :3001 + Vite :5173 with /api proxy
```

Open <http://localhost:5173>. The API runs on `http://localhost:3001` and the dev server
proxies every `/api` call, so no CORS setup is needed.

Migrations and seeding also run automatically on server boot: `data/` is created if
missing, pending migrations are applied, and the library is seeded when the `exercises`
table is empty. Running `bun run db:seed` twice never duplicates rows (upsert by slug).

### Scripts

| Script | What it does |
| --- | --- |
| `bun run dev` | Runs the API (`:3001`) and Vite client (`:5173`) together |
| `bun run dev:server` | API only, watch mode, `PORT=3001` |
| `bun run dev:client` | Vite dev server only (`:5173`, proxies `/api` → `:3001`) |
| `bun run build` | Compiles the SPA to `dist/client` |
| `bun run start` | Production server on `PORT` (default `3000`), API + SPA on one port |
| `bun run typecheck` | `tsc --noEmit` across server, shared and client |
| `bun run check` | `typecheck` followed by `build` |
| `bun run db:generate` | Drizzle: generate a new SQL migration from `server/db/schema.ts` |
| `bun run db:migrate` | Apply pending migrations |
| `bun run db:seed` | Upsert the 54 exercises and 4 preset routines |

### Production check locally

```bash
bun run build
NODE_ENV=production bun server/index.ts
# -> http://localhost:3000  (API + SPA on one port)
```

### Testing on your phone over Wi-Fi

```bash
# 1. find your LAN IP
ip addr | grep 'inet 192' || ifconfig | grep 'inet 192'

# 2. run Vite bound to all interfaces and point the proxy at your LAN-visible API
bunx vite --host 0.0.0.0
```

Then open `http://<LAN-IP>:5173` on the phone. If the API needs to be reachable too,
start it with `PORT=3001 bun server/index.ts` and keep Vite's proxy target on
`http://localhost:3001`; when testing a production build instead, just open
`http://<LAN-IP>:3000`.

> Ports 3000/3001 may already be used on a busy machine. Override with
> `PORT=4000 bun server/index.ts` and update `vite.config.ts`'s proxy target if needed.

## Project layout

```text
server/            Hono app, routes, middleware, Drizzle schema + seed + migrations
shared/types.ts    API DTOs shared by server and client (no `any`)
client/            React SPA (Vite root), Tailwind theme, pages and components
docs/              Deployment, architecture and PIN-upscale documentation
data/              SQLite database (gitignored, mounted as a volume in Docker)
```

## Documentation

- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Docker Compose, VPS (Caddy / Nginx +
  Certbot / Cloudflare Tunnel / systemd), SQLite backup and restore.
- [`docs/APP_DOCS.md`](docs/APP_DOCS.md) — architecture, schema, full API reference,
  exercise catalog rules, timer and audio design notes.
- [`docs/SECURITY_PIN_UPSCALE.md`](docs/SECURITY_PIN_UPSCALE.md) — how to put the app
  behind a password today (Caddy/Nginx/Cloudflare) and the blueprint for the built-in
  PIN lock.
- [`PROGRESS.md`](PROGRESS.md) — build log with verification evidence per step.

## Data ownership

Everything is local: `data/workout.db` (WAL mode) is the single source of truth. Use
**Stats → Export Data (JSON)** for a portable snapshot, or the `sqlite3 .backup`
procedure in `docs/DEPLOYMENT.md` for a byte-exact copy. There is no telemetry and no
outbound network call other than your own server.
