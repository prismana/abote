# Step 5: Stats Page (Weekly Dashboard, Calendar & Workout History)

## Objective
Build the backend analytics endpoints and mobile-first **Stats Page** (`/stats`) displaying current-week progress, an interactive workout calendar highlighting tracked dates, aggregate totals (Duration, Volume in Kg, Reps), and a detailed workout history log.

## Prerequisites
- Step 4 completed and verified.

## Backend API Endpoints (`server/routes/stats.ts`)

1. **`GET /api/stats/summary`**
   - Query param: `range=week | month | all` (default `week`, with Monday-start ISO week in local/request timezone offset).
   - Returns:
     - `workoutsCount`
     - `totalDurationSec`
     - `totalVolumeKg`
     - `totalReps`
     - `currentWeekDays`: array of 7 days (`Mon`..`Sun`) with boolean `hasWorkout` and `sessionCount`
     - `streakWeeks` or `activeDaysThisWeek`
2. **`GET /api/stats/calendar`**
   - Query params: `year` (e.g., `2026`), `month` (`1..12`).
   - Returns map/array of dates (`YYYY-MM-DD`) in that month that have completed workouts, including `sessionIds`, `totalDurationSec`, `totalVolumeKg`, and routine names.
3. **`GET /api/stats/history`**
   - Query params: `date` (optional `YYYY-MM-DD` filter), `limit` (default `20`), `offset` (default `0`).
   - Returns paginated list of completed `workout_sessions` ordered by `finishedAt DESC`, including per-exercise set summaries.
4. **`GET /api/stats/history/:sessionId`**
   - Returns full exercise-by-exercise and set-by-set breakdown for a past workout, plus ability to delete a historical log if needed (`DELETE /api/sessions/:id`).

## Frontend UI (`client/src/pages/StatsPage.tsx`)

### 1. Current Week Progress Dashboard
- Top summary card: **"This Week"** (with quick segmented toggle: `This Week | This Month | All Time`).
- 4 clean metric tiles (2×2 grid on mobile):
  - **Workouts** (count)
  - **Total Duration** (formatted `Xh Ym` or `Xm`)
  - **Total Volume** (`X,XXX kg`)
  - **Total Reps** (`X,XXX`)
- Compact **7-day strip (`M T W T F S S`)** highlighting which days this week have a logged workout.

### 2. Tracked Workout Calendar (`WorkoutCalendar.tsx`)
- Monthly calendar grid with `< Prev` and `Next >` month arrows + `"Today"` shortcut.
- Days with completed workouts show a distinct visual highlight/dot (and stronger ring if multiple sessions).
- Tapping a highlighted date filters the history list below (or opens a quick day summary sheet) with a `"Clear date filter"` chip.

### 3. Exercise Log / Workout History (`WorkoutHistoryList.tsx`)
- Chronological feed of completed workouts:
  - Routine name, date & time
  - Chips for `Duration`, `Volume (Kg)`, `Total Reps`, `Completed Sets`
- Tapping any workout card expands (or opens a detail drawer) showing:
  - Every exercise performed
  - Set-by-set table (`Set 1: 10 kg × 12`, `Set 2: 10 kg × 10`, or `Plank: 45s`)
  - Best set highlight + optional Delete log action with confirmation.

## Verification & Acceptance Criteria
- [ ] Finishing a workout in Step 4 immediately reflects in the **This Week** KPIs, the 7-day strip, the monthly calendar dot, and the History log.
- [ ] Switching between `This Week`, `This Month`, and `All Time` updates Duration, Volume (Kg), and Reps accurately.
- [ ] Navigating calendar months and clicking a tracked date filters/displays that day's logged sessions accurately.
- [ ] Empty states look polished when no workouts have been logged yet (with a CTA button back to `Workout`).
- [ ] Mobile viewport (`375px`) renders cleanly with zero clipping or overflow.
- [ ] `bun run typecheck && bun run build` passes.

## Handoff
Update `PROGRESS.md`, commit your work, and report `DONE` to the **Telegram gateway**.
