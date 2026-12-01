# Application & Architecture Documentation

## 1. Architecture

One Bun process serves both the API and the compiled SPA, so production is a single port
and a single deployable.

```text
┌──────────────────────────────┐        ┌───────────────────────────────────────┐
│  Browser / installed PWA     │        │  Bun runtime (one process)            │
│  React 19 + Vite + Tailwind  │  HTTP  │  Hono                                 │
│  - /            Workout      │◄──────►│   ├─ /api/*        JSON API           │
│  - /stats       Stats        │  /api  │   ├─ authGuard     (PIN hook)         │
│  - /exercise/:id Exercise    │        │   ├─ static dist/client + SPA fallback│
│  - service worker (offline)  │        │   └─ initDatabase() on boot           │
└──────────────────────────────┘        └───────────────┬───────────────────────┘
                                                        │ Drizzle ORM
                                                        ▼
                                         ┌───────────────────────────────────────┐
                                         │  bun:sqlite  data/workout.db          │
                                         │  WAL · foreign_keys ON · busy_timeout │
                                         └───────────────────────────────────────┘
```

```mermaid
flowchart LR
  PWA["React PWA<br/>Workout · Exercise Mode · Stats"] -- "/api/* JSON" --> API["Hono on Bun"]
  API --> AUTH["authGuard<br/>(single-user pass-through)"]
  API --> STATIC["dist/client + SPA fallback"]
  API -- "Drizzle ORM" --> DB[("bun:sqlite<br/>workout.db (WAL)")]
```

Key decisions:

- **Single port in production** — `server/index.ts` registers API routes first, then a
  static handler for `dist/client`, then an `index.html` fallback so deep links such as
  `/stats` and `/exercise/12` work on refresh.
- **No `any` in API contracts** — every request/response shape lives in
  `shared/types.ts` and is imported by both sides.
- **Boot-time database preparation** — `initDatabase()` applies pending migrations and
  seeds the library only when `exercises` is empty; both steps are idempotent.

## 2. Database schema

`server/db/schema.ts` (Drizzle, SQLite dialect), migrations in `server/db/migrations`.

| Table | Purpose | Key columns |
| --- | --- | --- |
| `exercises` | Seeded catalog + custom moves | `slug` (unique), `name`, `category` (legs/abs/upper_body/back), `muscle_group`, `equipment` (dumbbell/bodyweight), `tracking_type` (weight_reps/reps_only/duration_sec), `difficulty_rank` (1–3), `sort_order`, `default_rest_sec` |
| `routines` | Preset + custom templates | `slug` (unique, null for custom), `name`, `description`, `category` (+`custom`), `is_preset`, `default_exercise_rest_sec`, `created_at`, `updated_at` |
| `routine_exercises` | Ordered entries inside a routine | `routine_id` → `routines.id` (cascade), `exercise_id` → `exercises.id` (cascade), `position` (unique per routine), `target_sets`, `target_reps`, `target_duration_sec`, `rest_sec` |
| `workout_sessions` | One logged workout | `routine_id` → `routines.id` (set null), `routine_name` (snapshot), `status` (in_progress/completed/discarded), `started_at`, `finished_at`, `duration_sec`, `total_volume_kg`, `total_reps`, `notes` |
| `workout_sets` | Performed sets | `session_id` → `workout_sessions.id` (cascade), `exercise_id` → `exercises.id`, `exercise_order`, `set_number`, `weight_kg`, `reps`, `duration_sec`, `is_completed`, `completed_at` |
| `app_settings` | Key/value preferences | `key` (PK), `value`, `updated_at` |

Relationships: a routine has many `routine_exercises`; a session has many `workout_sets`;
deleting a routine cascades its entries and nulls the session's `routine_id`, while the
session keeps `routine_name` so history survives renames and deletions.

Indexes: `exercises(category, sort_order)`, `exercises.slug` unique,
`routines.slug` unique, `routine_exercises(routine_id, position)` unique,
`workout_sessions(status, started_at)`, `workout_sets(session_id, exercise_order,
set_number)`, `workout_sets(exercise_id)`.

## 3. REST API reference

All endpoints are JSON. Errors use `{ "error": "code", "message": "…" }` with 400 for
validation, 403 for read-only presets, 404 for missing rows and 409 for closed sessions.
With `APP_PIN` set, every `/api/*` route except `/api/health` and `/api/auth/*` needs the
PIN (see `docs/SECURITY_PIN_UPSCALE.md`).

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | `{ status: "ok", authMode: "single-user" \| "pin", timestamp }` |
| GET | `/api/exercises` | Catalog, always ordered `category` then `sort_order` (Easy → Hard). Filters: `category`, `equipment`, `search` |
| GET | `/api/routines` | Routines with `exerciseCount`, `estimatedSets`, ordered `preview` (first 4) |
| GET | `/api/routines/:id` | Full routine with joined exercises ordered by `position` |
| POST | `/api/routines` | Create a custom routine from `{ name, description?, defaultExerciseRestSec, exercises: [...] }` |
| PUT | `/api/routines/:id` | Update metadata and replace the exercise list (custom routines only) |
| DELETE | `/api/routines/:id` | Delete a custom routine (presets → 403) |
| POST | `/api/routines/:id/duplicate` | Copy any routine into a new custom routine (`… (Copy)`) |
| POST | `/api/sessions` | Start a workout from `{ routineId }`; prefills sets from the routine and discards any other in-progress session |
| GET | `/api/sessions/active` | Current `in_progress` session with exercises, sets and `previousSets`, or `{ session: null }` |
| GET | `/api/sessions/:id` | Any session with the same detail shape |
| PATCH | `/api/sessions/:id/sync` | Replace the session's set list while training (`{ sets: [...] }`); 409 when the session is closed |
| POST | `/api/sessions/:id/finish` | Mark completed, compute `durationSec`, `totalVolumeKg`, `totalReps`; optional `{ notes }` |
| DELETE | `/api/sessions/:id` | Mark discarded (kept out of stats, removed from "active") |
| GET | `/api/stats/summary` | `range=week\|month\|all` + `tzOffset`; totals, 7-day strip, `activeDaysThisWeek`, `streakWeeks` |
| GET | `/api/stats/calendar` | `year`, `month`, `tzOffset`; days that have completed workouts with session ids, volume and routine names |
| GET | `/api/stats/history` | Paginated completed sessions (`date`, `limit`, `offset`, `tzOffset`) with per-exercise summaries and best set |
| GET | `/api/stats/history/:sessionId` | Full set-by-set breakdown for one workout |
| GET | `/api/export` | Complete JSON snapshot: exercises, routines (+entries), sessions (+sets); sent as a download |

Timezone handling: the client sends `tzOffset = new Date().getTimezoneOffset()`, and the
server computes local midnights from it, so "This Week" starts on Monday in the user's
timezone regardless of the server's TZ.

## 4. Exercise catalog

54 seeded exercises, upserted by `slug` on every seed run:

| Category | Count | Difficulty range |
| --- | --- | --- |
| Legs | 19 | Easy → Hard (bodyweight → dumbbell) |
| Abs | 11 | Easy → Hard (core → lower abs) |
| Upper Body | 19 | Easy → Hard (biceps/triceps → presses) |
| Back | 5 | Easy → Hard (shrugs → dead hang) |

Rules encoded in the seed and enforced by ordering checks:

- `sort_order` is contiguous per category (`1..N`) and difficulty never decreases as
  `sort_order` grows.
- `tracking_type` drives the UI: `weight_reps` logs kg × reps, `reps_only` logs reps,
  `duration_sec` logs seconds (Plank targets 45s, Dead Hang 30s).
- Volume is `SUM(weight_kg * reps)` over **completed** sets only; bodyweight sets
  contribute 0 volume but still count reps. `total_reps` is `SUM(reps)` over completed
  sets.
- Preset routines: Leg Exercise (7 moves), Upper Exercise (7), Back Exercise (5),
  Abs Exercise (6). Presets are read-only — duplicate them to edit.

## 5. Timers, audio and resilience

**Zero-drift timers.** Elapsed time is `Date.now() - session.startedAt`; rest timers store
`endsAt = Date.now() + durationMs`. A single 250 ms tick re-renders the display, and a
`visibilitychange` listener re-reads the clock immediately when the tab returns. The
displayed value is always recomputed from wall time, so backgrounding the browser,
locking the phone, or a throttled timer cannot accumulate drift. Pausing stores
`frozenMs` instead of `endsAt`; resuming re-derives `endsAt` from it.

**Web Audio cues.** `client/src/lib/sound.ts` synthesizes everything with
`OscillatorNode` + `GainNode` — no MP3 files, no network requests. `unlockAudio()` runs
inside the Start Routine gesture to satisfy iOS autoplay rules. Cues: rising double-tone
(set done), 3-note chord (exercise done), triple beep + `navigator.vibrate([150,80,150])`
(rest finished), 4-note fanfare (workout finished). The mute flag persists in
`localStorage` and every function degrades to a no-op when `AudioContext` is unavailable.

**Wake lock.** `navigator.wakeLock.request("screen")` is held while Exercise Mode is
mounted and re-acquired on `visibilitychange`; release happens on unmount. All calls are
optional-chained, so unsupported browsers simply skip it.

**Autosave.** Every edit writes a draft to `localStorage` under
`workoutapp.draft.<sessionId>` and debounces a `PATCH /api/sessions/:id/sync` after
500 ms. On load, a draft newer than `session.startedAt` is merged over the server state
(the server owns structure, the draft owns typed values), so a refresh mid-workout
restores exactly where the user left off. `POST /finish` and discard clear the draft.

## 6. Frontend structure

```text
client/src/
  App.tsx                  shell: max-w-md container, bottom nav (hidden in Exercise Mode)
  pages/WorkoutPage.tsx    routines, resume banner, builder entry
  pages/ExerciseModePage.tsx  set logging, rest bar, finish/discard, wake lock, autosave
  pages/StatsPage.tsx      range toggle, KPI tiles, calendar, history, export
  components/              Sheet, RoutineCard, RoutineEditorModal, ExercisePickerModal,
                           RestTimerBar, FinishSessionModal, ConfirmSheet, WorkoutCalendar,
                           WorkoutHistoryList, WorkoutDetailSheet, Toaster, ErrorBoundary
  lib/api.ts               typed fetch wrapper (401 → /unlock hook, off by default)
  lib/sound.ts             Web Audio engine + haptics
  lib/sessionDraft.ts      localStorage draft save/load/merge
  lib/date.ts, format.ts   duration/date formatting helpers
  lib/toast.ts             tiny pub/sub toast store
```

Accessibility/mobile rules applied throughout: primary controls are at least 44×44 px,
sheets use `dvh` heights with a scrollable body, the viewport declares
`viewport-fit=cover` and `interactive-widget=resizes-content`, and safe-area padding is
applied to the bottom nav, rest bar and sheets.
