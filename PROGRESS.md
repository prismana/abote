# Build Progress

- [x] Step 1: Project Setup & Architecture (`step1-setup.md`)
- [x] Step 2: Database Schema & Exercise Seeding (`step2-database-and-seed.md`)
- [x] Step 3: Workout Page & Custom Routine Builder (`step3-workout-page.md`)
- [x] Step 4: Exercise Mode, Timers & Audio Cues (`step4-exercise-mode.md`)
- [x] Step 5: Stats Dashboard, Calendar & History (`step5-stats-page.md`)
- [x] Step 6: Mobile UX Polish, PWA & JSON Backup (`step6-mobile-pwa-polish.md`)
- [x] Step 7: Docs, PIN Upscale Guide & Docker/VPS Deployment (`step7-docs-and-deploy.md`)

## Log

### Step 1 — DONE (2026-12-01)

Files created:
- `package.json`, `tsconfig.json`, `vite.config.ts`, `drizzle.config.ts`, `.env.example`, `.gitignore`
- `shared/types.ts` — API DTOs + domain types (Exercise, Routine, Session, Set, AuthMode)
- `server/env.ts` — zod-validated env (PORT, DATABASE_PATH, APP_PIN, AUTH_SECRET)
- `server/middleware/auth.ts` — `authGuard`, pass-through when APP_PIN unset, constant-time PIN check ready
- `server/routes/health.ts` — `GET /api/health`
- `server/index.ts` — Hono app, `/api/*` + static `dist/client` with SPA fallback
- `client/index.html`, `client/src/{main.tsx,App.tsx,index.css}`, `lib/api.ts`, `pages/*`
- `client/public/favicon.svg`, `data/.gitkeep`

Verification:
- `bun install` — clean (138 packages)
- `bun run typecheck` — 0 errors
- `bun run build` — `dist/client/index.html` + assets emitted
- `GET /api/health` — 200 `{"status":"ok","authMode":"single-user","timestamp":...}` (tested on PORT=3100; 3000 is occupied by an unrelated local service on this host)
- `/` → 200 HTML, `/stats` → 200 HTML (SPA fallback), `/api/unknown` → 404 JSON, `/assets/*` → 200
- DOM smoke render (happy-dom against the built bundle, 375px viewport): app shell renders, Workout↔Stats tab switching works, `/exercise/:sessionId` hides the bottom nav

### Step 2 — DONE (2026-12-01)

Files created:
- `server/db/schema.ts` — 6 tables (exercises, routines, routine_exercises, workout_sessions, workout_sets, app_settings) with FKs, indexes, enum-typed columns
- `server/db/index.ts` — `bun:sqlite` connection, WAL + `foreign_keys = ON` + busy timeout, `data/` auto-created
- `server/db/migrations/0000_*.sql` — drizzle-kit generated migration
- `server/db/migrate.ts`, `server/db/seed.ts`, `server/db/init.ts`
- `server/index.ts` — calls `initDatabase()` on boot (migrate + seed when empty)
- `shared/types.ts` — DTOs aligned to the schema

Verification:
- `bun run db:migrate && bun run db:seed` — creates `data/workout.db` cleanly
- Two consecutive `db:seed` runs — `exercises=54`, `routines=4` both times (idempotent, 0 duplicate slugs/positions)
- Category counts: legs=19, abs=11, upper_body=19, back=5
- Difficulty monotonic Easy->Hard inside every category: 0 violations
- `PRAGMA journal_mode` = wal, `foreign_key_check` = no rows
- Fresh-DB server boot: auto-migrated + seeded (54/4), `/api/health` 200
- `bun run typecheck` — 0 errors

Spec note: the step-2 list places Push-Ups (diff 2) after Overhead Press (diff 3), and the legs preset places Standing Calf Raise DB (diff 2) after Romanian Deadlift (diff 3). Both conflict with the "strict Easy -> Hard" rule; kept all exercises/difficulties, reordered so difficulty never decreases.

### Step 3 — DONE (2026-12-01)

Files created/modified:
- `server/routes/exercises.ts` — `GET /api/exercises` with category/equipment/search filters, always Easy -> Hard
- `server/routes/routines.ts` — list (counts + preview), detail, POST, PUT, DELETE, POST /:id/duplicate; presets are read-only (403)
- `server/routes/sessions.ts` — `POST /api/sessions` (starts a workout, only one in_progress at a time), `GET /api/sessions/active`
- `shared/types.ts` — RoutineSummary/RoutineDetail/RoutineExerciseInput/CreateRoutineInput/ActiveSessionResponse
- `client/src/lib/api.ts` — typed wrappers (put, routines, exercises, sessions)
- `client/src/lib/labels.ts` — category/difficulty/equipment labels
- `client/src/components/Sheet.tsx`, `RoutineCard.tsx`, `ExercisePickerModal.tsx`, `RoutineEditorModal.tsx`
- `client/src/pages/WorkoutPage.tsx` — header + New Routine, resume banner, My Routines / Preset Routines, start/edit/duplicate/delete

Verification:
- API smoke suite (33 checks): exercises filters + 54 count, routine list/detail ordering, create mixed DB+BW+timed routine, update/reorder, duplicate, delete, preset guards, session start/active — all PASS
- UI smoke suite (40 checks, happy-dom rendering the production bundle at 375x812 against the live API): preset cards, editor, picker (search + category + equipment), save, reload persistence, edit/rename, duplicate, delete confirm/cancel, Start Routine -> `/exercise/:id`, nav hidden — all PASS
- `bun run typecheck` + `bun run build` — PASS
- Browser binary unavailable on this host (libnspr4 missing), so the 375px no-overflow criterion is verified structurally (no fixed widths, `overflow-x-auto` only on the picker tab strip), not by real layout

### Step 4 — DONE (2026-12-01)

Files created/modified:
- `server/routes/sessions.ts` — prefill sets on start, `previousSets` from the last completed session, `GET /:id`, `PATCH /:id/sync` (set replace), `POST /:id/finish` (duration/volume/reps), `DELETE /:id` (discard); `defaultExerciseRestSec` in the detail payload
- `client/src/lib/sound.ts` — Web Audio cues (unlock, set done, exercise done, timer finished + vibrate, workout fanfare) with a persistent mute flag and safe no-op fallback
- `client/src/lib/format.ts` — `MM:SS`/`HH:MM:SS` clock, previous-set labels, kg formatting
- `client/src/lib/sessionDraft.ts` — localStorage draft save/load/merge + set-input mapper
- `client/src/components/RestTimerBar.tsx`, `FinishSessionModal.tsx`, `ConfirmSheet.tsx`
- `client/src/pages/ExerciseModePage.tsx` — sticky header + elapsed clock, set table (Set/Previous/Kg/Reps-or-Sec/Done), hold timer, add/remove set, rest bar, finish + discard flows, wake lock, autosave/sync

Verification:
- Session API suite (33 checks): prefilled sets, sync edits/add/remove, finish totals (volume 2340kg, reps 148), double-finish guard (409), previousSets on the next run, timed plank targets, discard — all PASS
- Exercise-mode UI suite (40 checks, happy-dom against the live API): wall-clock elapsed (session backdated 65s rendered `01:05`), value edits persisted through debounce + full refresh, done toggle → Set Rest, +15/-15/pause/resume/skip, exercise-complete → Next Exercise Rest, Add Set, hold countdown, finish modal → `/stats` with notes/totals, Previous column populated, discard confirm/cancel, mute toggle — all PASS
- Step 3 UI suite re-run — still all PASS (no regressions)
- `bun run typecheck` + `bun run build` — PASS
- Zero-drift is structural: elapsed and rest derive from `Date.now()` timestamps re-read on a 250ms tick and on `visibilitychange`; nothing counts intervals. Audio cues ran without errors under a DOM with no `AudioContext` (guarded no-op).

### Step 5 — DONE (2026-12-01)

Files created/modified:
- `server/routes/stats.ts` — `GET /api/stats/summary` (week/month/all, Mon-start week, 7-day strip, streak), `/calendar` (month map by local date), `/history` (paginated, date filter, per-exercise summaries + best set), `/history/:sessionId` (full breakdown); timezone handled from the client's `tzOffset`
- `shared/types.ts` — StatsSummary/StatsDayCell/CalendarResponse/HistoryItem/HistoryResponse
- `client/src/lib/api.ts` — stats wrappers that send `tzOffset`
- `client/src/lib/date.ts` — duration/volume formatting, Monday-first month grid, month shifting
- `client/src/components/WorkoutCalendar.tsx`, `WorkoutHistoryList.tsx`, `WorkoutDetailSheet.tsx`
- `client/src/pages/StatsPage.tsx` — range toggle, 2x2 KPI tiles, 7-day strip, calendar with date filter, history feed with load-more, detail sheet with best-set highlight + delete

Verification:
- Stats API suite (39 checks): week/month/all totals, discarded excluded, 7-day strip + streak, calendar aggregation, history pagination/date filter/best set, detail 404s, delete removes log, UTC+7 vs UTC date placement — all PASS
- Stats UI suite (23 checks): tiles update across ranges (4 → 3 → 5 workouts), calendar dot counts, date filter narrows the feed and clears, month prev/Today, detail sheet set-by-set + best + notes, delete log refreshes totals, empty state CTA → `/` — all PASS
- `bun run typecheck` + `bun run build` — PASS
- Note: an invalid `date` (e.g. 2026-13-01) initially returned 200 because `new Date(Date.UTC(2026,12,1))` rolls over; now rejected with 400 after validating month/day and round-tripping the date.

### Step 6 — DONE (2026-12-01)

Files created/modified:
- `client/public/manifest.webmanifest`, `client/public/sw.js`, `client/public/icons/*` (192, 512, maskable 512, apple-touch 180, 32px favicon — generated with Pillow)
- `client/index.html` — manifest + icon links, `viewport-fit=cover`, `interactive-widget=resizes-content`, apple meta tags
- `client/src/main.tsx` — ErrorBoundary wrapper + production-only SW registration
- `client/src/components/ErrorBoundary.tsx`, `Toaster.tsx`
- `client/src/lib/toast.ts`, `client/src/lib/download.ts`
- `server/routes/export.ts` + `/api/export` mount
- `server/index.ts` — exact content types for manifest/SW (no-cache) and real-file static serving before SPA fallback
- `client/src/lib/api.ts` — 401 → `/unlock` hook behind `PIN_MODE_ENABLED` (off), `getExportSnapshot`
- Tap targets raised to >= 44px (calendar arrows/Today/day cells/chips, picker equipment chips, editor reorder buttons, Add/Remove Set, range toggle, clear-filter chips); haptics on set done / mute / save / export; toasts on routine save+duplicate+delete, workout finished, workout discarded, log deleted, backup downloaded, sync failure
- Stats header now has an Export Data (JSON) button

Verification:
- Export suite (13 checks): 200 + JSON + `workout-backup-YYYY-MM-DD.json` filename, counts match content, 54 exercises, custom routine with exercise slugs, session with set rows — all PASS
- PWA/toast suite (24 checks): manifest fields and all icons served 200 with correct MIME, SW caches shell + keeps `/api/*` network-first, built HTML meta links, no control under 44px in source, export button hits `/api/export` and toasts, delete log toasts and auto-dismisses — all PASS
- PIN readiness on a second port (APP_PIN=1234): `/api/health` → `authMode:"pin"`, `/api/exercises` 401 without PIN, 200 with `x-app-pin`, 200 with `app_pin` cookie, `/api/auth/*` bypasses the guard, SPA still 200
- `bun run typecheck` + `bun run build` — PASS
- No real browser on this host, so Lighthouse/375px layout is verified structurally (manifest+icons served correctly, no fixed widths, dvh sheets, no <44px controls), not by pixel rendering

### Step 7 — DONE (2026-12-01)

Files created:
- `Dockerfile` — multi-stage `oven/bun:1-alpine`: builder installs + `bun run build`; runner installs production deps, copies `server/`, `shared/`, `dist/client`, creates `/app/data`, exposes 3000, `HEALTHCHECK` on `/api/health`
- `.dockerignore`, `docker-compose.yml` — `workout-app` service, `restart: unless-stopped`, `./data:/app/data`, `${APP_PORT:-3000}:3000`, env for PORT/DATABASE_PATH/APP_PIN/AUTH_SECRET, healthcheck
- `README.md` — overview, stack, local setup, scripts table, phone-over-Wi-Fi instructions, layout, doc links
- `docs/DEPLOYMENT.md` — Docker Compose, updates, Caddy, Nginx + Certbot, Cloudflare Tunnel, native systemd, SQLite backup (`.backup` + `VACUUM INTO` + cron retention) and restore, troubleshooting
- `docs/APP_DOCS.md` — ASCII + Mermaid architecture, 6-table schema with relationships/indexes, full REST reference, exercise catalog rules, volume formula, timer/audio/wake-lock/autosave design
- `docs/SECURITY_PIN_UPSCALE.md` — proxy-level protection (Caddy/Nginx/Cloudflare Access) plus the native PIN blueprint (hashed PIN, signed cookie, auth routes, rate limiter, keypad screen, 401 stub wiring, data-safe migration checklist)
- `.env.example` — documented `APP_PORT` for Compose

Verification:
- `docker build -t workout-app:test .` — succeeded; container started, seeded 54 exercises + 4 routines into a fresh volume, `/api/health` 200, `/api/routines` + `/api/stats/summary` 200, `/` and `/stats` 200, healthcheck reached `healthy`, restart logged `[db] ready (54 exercises)` with no duplicate seed
- `APP_PORT=8090 docker compose up -d --build` — build + start + healthy on 8090, then `compose down` clean
- Production single-port parity re-verified on the host (3102, since 3000 is occupied by an unrelated local app): `/`, `/stats`, `/api/health` all 200
- Docs scan: no TODO/FIXME/placeholder strings; every referenced script exists in `package.json`
- `bun run typecheck` + `bun run build` — PASS


