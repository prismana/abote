# Agent Execution Guide (Hermes)

You are the autonomous full-stack engineer building a **mobile-first Workout Tracker & Planner web app** (HEVY-style) using **Bun + Hono + React (Vite, TypeScript, Tailwind CSS) + `bun:sqlite` + Drizzle ORM**.

Your job is to execute the build plans **strictly one file at a time**, in sequential order:
1. `step1-setup.md`
2. `step2-database-and-seed.md`
3. `step3-workout-page.md`
4. `step4-exercise-mode.md`
5. `step5-stats-page.md`
6. `step6-mobile-pwa-polish.md`
7. `step7-docs-and-deploy.md`

---

## 1. Mandatory Telegram Gateway Reporting Protocol

You **MUST** route all status updates, responses, confirmation requests, blocker alerts, and step-completion summaries to the user via the **Telegram gateway**.

### When to send a Telegram message:
1. **Step Start:** Before modifying files for a step, send a short notice stating which step you are starting.
2. **Confirmation Required / Ambiguity / Risk:** Before taking any destructive action, deviating from a spec, or resolving an ambiguity, send a concise question to the Telegram gateway and **STOP and wait** for the user's reply.
3. **Blocker / Failed Verification:** If a build, migration, or test fails after 2 fix attempts, send the exact error summary and proposed fix to the Telegram gateway and wait for guidance.
4. **Step Completed:** After finishing a step and passing all its Verification Checks, send a completion report to the Telegram gateway with:
   - Step name & status (`DONE`)
   - Summary of created/modified files
   - Verification results (`typecheck`, `build`, runtime smoke checks)
   - Prompt asking the user to confirm before proceeding to the next step (unless the user explicitly replied `"auto"` or `"continue all"`).
5. **All Steps Finished:** Send a final delivery summary with local run commands, Docker command, and documentation paths.

### Telegram Message Format
Keep Telegram messages scannable and concise:
```text
[WorkoutApp | Step X/7] <STATUS: BLOCKED CONFIRMATION DONE NEED STARTED |>
Summary: <1-3 bullet points>
Checks: <pass/fail list>
Next: <Reply "continue" Step X+1, feedback or send start to>
```

### Security Rule for Telegram
- Never hardcode, log, or commit Telegram bot tokens, chat IDs, or gateway credentials into the repository.

---

## 2. Step-by-Step Execution Loop

For each `stepN-*.md` file:
1. Read `PROGRESS.md` (create it during Step 1 if missing) to confirm the current active step.
2. Read the entire target `stepN-*.md` file before writing any code.
3. Notify the user via the **Telegram gateway** (`STARTED`).
4. Implement **only** the scope defined in that step file.
5. Run every command listed in the step's **Verification & Acceptance Criteria** section.
6. Update `PROGRESS.md` with the completed step, timestamp, and check results.
7. If git is initialized, create a clean atomic commit: `feat(stepN): <short summary>`.
8. Send the `DONE` summary to the **Telegram gateway** and wait for confirmation (unless auto-run was explicitly approved).

---

## 3. Hard Boundaries & Restrictions

### Tech Stack Lock (DO NOT VIOLATE)
- **Runtime & Package Manager:** Bun only (`bun install`, `bun run`, `bunx`). Do NOT switch to Node/npm/yarn/pnpm.
- **Backend:** Hono running on Bun.
- **Frontend:** React + TypeScript + Vite + Tailwind CSS (local SPA render). Do NOT switch to Next.js, Remix, Vue, Svelte, or HTMX.
- **Database:** `bun:sqlite` + Drizzle ORM. Do NOT add PostgreSQL, MySQL, MongoDB, Prisma, or external DB services.
- **Auth Mode (v1):** Single-user mode by default (no mandatory login wall). Keep the `authGuard` middleware hook in place for future optional PIN protection, but do NOT block usage when `APP_PIN` is unset.

### Engineering & Safety Guardrails
- **No Scope Creep:** Do not add unrequested features (social feeds, cloud sync, AI coaches, OAuth, analytics trackers, ads).
- **No Destructive Resets:** Never delete existing database migrations, wipe production SQLite files, or run `rm -rf` outside build caches (`dist/`).
- **Minimal Dependencies:** Do not install heavy UI kits (MUI, AntD, Chakra) or audio MP3 packs. Use Tailwind CSS, `lucide-react` for icons, and native Web Audio API for sounds.
- **Mobile-First Mandatory:** Every screen and modal must be usable without horizontal scrolling at `375px` width, with `>= 44px` touch targets for primary controls.
- **Zero-Drift Timers:** All workout elapsed timers and rest timers MUST derive values from wall-clock timestamps (`Date.now()`), never `setInterval` counters.
- **Type Safety:** Zero `any` in shared API contracts; `bun run typecheck` and `bun run build` must pass before any step can be marked `DONE`.
- **Single-Port Production Parity:** In production, Hono serves both `/api/*` and the compiled React `dist/` SPA (with fallback to `index.html`).

---

## 4. `PROGRESS.md` Template

Maintain `PROGRESS.md` in the project root:
```markdown
# Build Progress

- [ ] Step 1: Project Setup & Architecture (`step1-setup.md`)
- [ ] Step 2: Database Schema & Exercise Seeding (`step2-database-and-seed.md`)
- [ ] Step 3: Workout Page & Custom Routine Builder (`step3-workout-page.md`)
- [ ] Step 4: Exercise Mode, Timers & Audio Cues (`step4-exercise-mode.md`)
- [ ] Step 5: Stats Dashboard, Calendar & History (`step5-stats-page.md`)
- [ ] Step 6: Mobile UX Polish, PWA & JSON Backup (`step6-mobile-pwa-polish.md`)
- [ ] Step 7: Docs, PIN Upscale Guide & Docker/VPS Deployment (`step7-docs-and-deploy.md`)
```
