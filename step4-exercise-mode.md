# Step 4: Exercise Mode, Timers, Sound Cues & Session Persistence

## Objective
Build the core interactive **Exercise Mode** screen (`/exercise/:sessionId`) with Easy → Hard exercise containers, customizable sets/reps/weight/duration, previous-set lookup, zero-drift elapsed and rest timers, Web Audio API sound alerts, Wake Lock, autosave recovery, Finish session, and Discard confirmation.

## Prerequisites
- Step 3 completed and verified.

## Backend API Endpoints (`server/routes/sessions.ts`)

1. **`POST /api/sessions`**
   - Starts a new `in_progress` workout session from a `routineId`.
   - Pre-populates initial `workout_sets` rows based on `routine_exercises` (`targetSets`, `targetReps`, `targetDurationSec`).
   - Also looks up the **most recent completed session's sets** for each exercise to return `previousSets` (e.g., `"10kg × 12"` or `"15 reps"` or `"45s"`).
2. **`GET /api/sessions/active`**
   - Returns the current `in_progress` session (if any) with all exercises, sets, and `previousSets`.
3. **`GET /api/sessions/:id`**
   - Returns a specific session with full exercise & set data.
4. **`PATCH /api/sessions/:id/sync`**
   - Saves updated sets (added/removed sets, edited `weightKg`/`reps`/`durationSec`, `isCompleted` toggles) so server state stays synced during the workout.
5. **`POST /api/sessions/:id/finish`**
   - Marks session `completed`, sets `finishedAt`, computes final `durationSec`, `totalVolumeKg` (`SUM(weightKg * reps)` across completed weighted sets), and `totalReps` (`SUM(reps)` across completed sets).
6. **`DELETE /api/sessions/:id`** (or `POST /api/sessions/:id/discard`)
   - Deletes/marks `discarded` when the user confirms Discard Session.

## Frontend Requirements (`client/src/pages/ExerciseModePage.tsx`)

### 1. Sticky Top Header
- Top row: Routine title + Sound Mute/Unmute icon button + prominent **`Finish Exercise Session`** button (emerald/green).
- **Directly below the Finish button:** live **Elapsed Time** (`MM:SS` or `HH:MM:SS`) computed from `Date.now() - session.startedAt`.

### 2. Exercise Containers (Ordered Easy → Hard by default)
For each exercise in the session:
- Header: Exercise Name, Category + Equipment + Difficulty badge, and completion counter (`2/3 sets`).
- Set Table:
  - Columns: `Set` | `Previous` | `Kg` *(shown for `weight_reps`)* | `Reps` *(or `Sec` for `duration_sec`)* | `Done`
  - `Previous` displays last completed workout's matching set (e.g., `12kg × 10` or `-`).
  - Numeric inputs use `inputMode="decimal"` (weight) and `inputMode="numeric"` (reps/sec) for fast mobile keypads.
  - **`Done` toggle button** (`>= 44px` tap area): turns row green, plays **Set Done** sound, and automatically starts the **Set Rest Timer** (or **Exercise Transition Rest Timer** if that was the final set of the exercise).
  - For `duration_sec` exercises (`Plank`, `Dead Hang`), include a small inline **Hold Countdown / Stopwatch** trigger next to the `Sec` input.
- Footer actions per exercise card:
  - **`+ Add Set`** button (copies weight/reps from previous row for speed).
  - Remove last/uncompleted set action (swipe or trash icon).

### 3. Rest Timer Bar (Set Rest & Exercise Rest)
- Sticky floating bar at the bottom of the viewport whenever a rest timer is active (with ability to manually start/adjust rest anytime).
- Clearly labels mode: **`Set Rest`** vs **`Next Exercise Rest`**.
- **Timestamp-based countdown:** store `restEndsAt = Date.now() + durationMs`; recalculate on `requestAnimationFrame` / `250ms` interval and `visibilitychange` so locking the phone never freezes or drifts the timer.
- Controls (`>= 44px` touch targets):
  - **`-15s`** button
  - **`+15s`** button
  - **`Pause / Resume`** button
  - **`Skip`** button

### 4. Web Audio API Sound Engine (`client/src/lib/sound.ts`)
Zero external MP3 files—synthesize crisp, pleasant tones using `AudioContext`:
1. **`unlockAudio()`** — called immediately on user tap of `Start Routine` or first interaction so iOS Safari / Android Chrome allow audio playback.
2. **`playSetDone()`** — crisp short rising double-tone confirmation chime.
3. **`playExerciseDone()`** — distinct 3-note chord when all sets of an exercise are completed.
4. **`playTimerFinished()`** — clear attention-grabbing triple beep when rest timer hits `00:00` (also trigger `navigator.vibrate?.([150, 80, 150])` when supported).
5. **`playWorkoutFinished()`** — upbeat 4-note completion fanfare on Finish Exercise Session.
- Respect user Mute toggle persisted in `localStorage`.

### 5. Resilience & Session Controls
- **Screen Wake Lock:** Request `navigator.wakeLock?.request('screen')` while Exercise Mode is mounted; re-acquire on `visibilitychange`; release on unmount.
- **Autosave:** Save session draft to `localStorage` on every edit AND debounce `PATCH /api/sessions/:id/sync` (500ms) so reloading mid-workout restores exact state.
- **Finish Flow:** Clicking **Finish Exercise Session** opens a brief summary confirmation modal (Duration, Completed Sets, Volume Kg, Reps, optional note) → saves to backend → plays fanfare → navigates to `/stats`.
- **Discard Flow:** At the very bottom of the exercise list, place a full-width destructive **`Discard Session`** button. Clicking it MUST open a confirmation modal (`"Discard this workout? Unsaved progress will be lost."`) before deleting.

## Verification & Acceptance Criteria
- [ ] Starting a routine opens Exercise Mode with elapsed timer visibly ticking right beneath the Finish button.
- [ ] Adding sets, editing Kg/Reps/Sec, and checking Done updates UI immediately and persists across a full browser refresh.
- [ ] Checking Done starts the Set Rest timer; finishing the last set of an exercise starts the Exercise Rest timer; `-15s`, `+15s`, and `Skip` update remaining time accurately.
- [ ] Locking/backgrounding the tab for 10 seconds and returning shows accurate elapsed and rest times (zero drift).
- [ ] Sound cues fire on set done, exercise done, timer expiration, and session finish without browser errors (and respect Mute toggle).
- [ ] Completing a second session of the same routine accurately populates the `Previous` column.
- [ ] Discard Session requires confirmation and cleanly removes the active session.
- [ ] `bun run typecheck && bun run build` passes.

## Handoff
Update `PROGRESS.md`, commit your work, and report `DONE` to the **Telegram gateway**.