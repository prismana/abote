# Step 1: Project Setup, Architecture & Auth Hook

## Objective
Initialize the Bun + Hono + React (Vite + TypeScript + Tailwind CSS) single-repo web application with a clean folder structure, shared TypeScript types, single-user-ready `authGuard` middleware hook (upscaleable to PIN protection later), and a working `/api/health` endpoint.

## Prerequisites
- Bun installed (`bun --version`).
- Read `agent.md` and create `PROGRESS.md` in the project root.

## Folder Structure
Create this clean monorepo-free single-package structure:
```text
.
├── package.json
├── tsconfig.json
├── vite.config.ts
├── drizzle.config.ts
├── .env.example
├── .gitignore
├── PROGRESS.md
├── data/                    # SQLite database storage (gitignored except .gitkeep)
├── shared/
│   └── types.ts             # Shared API DTOs & domain types
├── server/
│   ├── index.ts             # Hono app entry (serves /api/* + static dist/ in prod)
│   ├── env.ts               # Typed env loader (PORT, DATABASE_PATH, APP_PIN, AUTH_SECRET)
│   ├── middleware/
│   │   └── auth.ts          # Pass-through hook when APP_PIN is unset; ready for PIN upscale
│   └── routes/
│       └── health.ts        # GET /api/health
└── client/
    ├── index.html           # Mobile viewport meta, theme-color, title
    └── src/
        ├── main.tsx
        ├── App.tsx          # Bottom-nav shell with Workout & Stats routes
        ├── index.css        # Tailwind imports + mobile safe-area utilities
        ├── lib/
        │   └── api.ts       # Typed fetch wrapper
        └── pages/
            ├── WorkoutPage.tsx   # Placeholder
            ├── ExerciseModePage.tsx # Placeholder
            └── StatsPage.tsx     # Placeholder
```

## Technical Requirements

1. **Dependencies:**
   - Runtime: `hono`, `drizzle-orm`, `react`, `react-dom`, `react-router-dom`, `lucide-react`, `zod`
   - Dev: `typescript`, `@types/react`, `@types/react-dom`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `drizzle-kit`, `concurrently` (or Bun script runner for dev)

2. **Scripts in `package.json`:**
   - `dev:server`: `bun --watch server/index.ts` (runs on port `3001` in dev, configurable via `PORT`)
   - `dev:client`: `bunx vite` (runs on port `5173`, proxies `/api` to `http://localhost:3001`)
   - `dev`: runs both `dev:server` and `dev:client` concurrently
   - `build`: `bunx vite build` (outputs client bundle to `dist/client`)
   - `start`: `NODE_ENV=production bun server/index.ts` (serves `/api/*` and static files from `dist/client` with SPA fallback)
   - `typecheck`: `bunx tsc --noEmit`

3. **Environment Variables (`.env.example`):**
   ```env
   PORT=3000
   DATABASE_PATH=./data/workout.db
   # Optional future upscale: leave empty for single-user no-login mode
   APP_PIN=
   AUTH_SECRET=
   ```

4. **Future-Ready Auth Middleware (`server/middleware/auth.ts`):**
   - Implement `authGuard` Hono middleware applied to `/api/*` (excluding `/api/health` and `/api/auth/*`).
   - Behavior in v1:
     - If `!env.APP_PIN`, immediately call `await next()` (zero friction single-user mode).
     - Include clean, documented extension point + `GET /api/health` returning `{ status: "ok", authMode: env.APP_PIN ? "pin" : "single-user", timestamp }`.

5. **Mobile-First App Shell (`client/src/App.tsx`):**
   - Centered max-width container (`max-w-md mx-auto min-h-dvh`) with dark-first or crisp high-contrast athletic theme (dark slate background `#0f172a` / `#09090b`, emerald/blue primary accents).
   - Fixed bottom navigation bar with 2 tabs: **Workout** (`/`) and **Stats** (`/stats`), hidden while in `/exercise/:sessionId` (Exercise Mode).
   - Respect iOS safe-area bottom inset (`pb-[env(safe-area-inset-bottom)]`).

## Verification & Acceptance Criteria
- [ ] `bun install` completes cleanly without errors.
- [ ] `bun run typecheck` passes with 0 errors.
- [ ] `bun run build` produces `dist/client/index.html`.
- [ ] Starting the server (`bun server/index.ts`) responds to `GET http://localhost:3000/api/health` with HTTP 200 and `{ "status": "ok", "authMode": "single-user", ... }`.
- [ ] Opening `http://localhost:3000` loads the React app shell with working bottom tab switching between `Workout` and `Stats`.

## Handoff
Update `PROGRESS.md`, commit your work, and report `DONE` to the **Telegram gateway**.