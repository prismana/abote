# Step 6: Mobile UX Polish, PWA Support & Data Export

## Objective
Make the app feel native on mobile ("Add to Home Screen"), harden UX edge cases (loading skeletons, toast notifications, error boundaries), and add one-tap JSON backup/export so the user always owns their workout data.

## Prerequisites
- Step 5 completed and verified.

## Tasks

1. **PWA Setup (`client/public/` & `client/index.html`):**
   - Add `manifest.webmanifest` with `display: "standalone"`, mobile app name, dark `background_color` & `theme_color`, and crisp SVG/PNG app icons (`192x192`, `512x512`, `apple-touch-icon`).
   - Add iOS/Android mobile meta tags (`viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`).
   - Add lightweight Service Worker (or Vite PWA config) to cache static shell assets while keeping `/api/*` network-first.

2. **Mobile Ergonomics & UI Audit (`375px` – `430px`):**
   - Verify all interactive buttons meet `>= 44px` minimum tap target.
   - Ensure sticky headers and bottom navigation never overlap inputs or the Discard button when the mobile soft keyboard opens.
   - Add subtle haptic feedback (`navigator.vibrate?.(15)`) on key toggles where supported.
   - Add clean toast notifications for routine saved, workout finished, workout discarded, and API errors.
   - Add global React Error Boundary so unexpected crashes show a clean recovery screen.

3. **Data Portability (Backup / Export):**
   - Add `GET /api/export` returning a structured JSON snapshot of all custom routines, workout sessions, and sets.
   - Add a subtle **"Export Data (JSON)"** action in the Stats page header (or settings drawer) that downloads `workout-backup-YYYY-MM-DD.json`.

4. **Future PIN Upscale Readiness Check:**
   - Verify `server/middleware/auth.ts` cleanly separates public routes (`/api/health`, `/api/auth/*`) from protected `/api/*` routes.
   - Add a clean `client/src/lib/api.ts` 401 handler stub (commented/ready to redirect to `/unlock` once PIN mode is enabled in the future).

## Verification & Acceptance Criteria
- [ ] Lighthouse / browser dev tools confirm valid `manifest.webmanifest` and no broken icon links.
- [ ] `GET /api/export` downloads valid JSON containing routines and workout history.
- [ ] All pages (`Workout`, `Exercise Mode`, `Stats`, modals) tested at `375x812` mobile viewport with zero horizontal scrollbars or obscured buttons.
- [ ] `bun run typecheck && bun run build` passes cleanly.

## Handoff
Update `PROGRESS.md`, commit your work, and report `DONE` to the **Telegram gateway**.
