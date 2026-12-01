# Build Progress

- [x] Step 1: Project Setup & Architecture (`step1-setup.md`)
- [ ] Step 2: Database Schema & Exercise Seeding (`step2-database-and-seed.md`)
- [ ] Step 3: Workout Page & Custom Routine Builder (`step3-workout-page.md`)
- [ ] Step 4: Exercise Mode, Timers & Audio Cues (`step4-exercise-mode.md`)
- [ ] Step 5: Stats Dashboard, Calendar & History (`step5-stats-page.md`)
- [ ] Step 6: Mobile UX Polish, PWA & JSON Backup (`step6-mobile-pwa-polish.md`)
- [ ] Step 7: Docs, PIN Upscale Guide & Docker/VPS Deployment (`step7-docs-and-deploy.md`)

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
