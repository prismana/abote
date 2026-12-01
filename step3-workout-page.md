# Step 3: Workout Page & Custom Routine Builder

## Objective
Build the backend REST APIs and mobile-first React UI for the **Workout Page**, allowing users to browse preset and custom routines, explore the 54-exercise library grouped by body part (Easy → Hard), create/edit/delete custom routines, and launch **Exercise Mode** via the **Start Routine** button.

## Prerequisites
- Step 2 completed and verified.

## Backend API Endpoints (`server/routes/exercises.ts` & `server/routes/routines.ts`)

Validate all payloads with `zod`.

1. **`GET /api/exercises`**
   - Optional query params: `category`, `equipment`, `search`
   - Always sorted by `category`, then `sortOrder ASC` (Easy → Hard).
2. **`GET /api/routines`**
   - Returns all routines with exercise count, estimated sets, category badge, `isPreset`, and ordered exercise preview list.
3. **`GET /api/routines/:id`**
   - Returns full routine details with joined exercises sorted by `position ASC`.
4. **`POST /api/routines`**
   - Create custom routine (`name`, `description`, `defaultExerciseRestSec`, `exercises: [{ exerciseId, targetSets, targetReps, targetDurationSec, restSec }]`).
5. **`PUT /api/routines/:id`**
   - Update routine metadata, exercise list, set targets, and order.
6. **`DELETE /api/routines/:id`**
   - Delete custom routine (also allow duplicating a preset routine into a custom routine so users never lose defaults).

## Frontend UI (`client/src/pages/WorkoutPage.tsx` + components)

### Layout (Mobile-First, `375px` clean)
1. **Header:** App title (`Workout`) + primary **`+ New Routine`** button.
2. **Active Session Banner (if an `in_progress` session exists):**
   - Sticky alert card at top: `"Workout in progress — Resume"` so users never lose an active session if they navigated away.
3. **Routine Sections:**
   - **My Routines** (user-created custom collections)
   - **Preset Routines** (`Leg Exercise`, `Upper Exercise`, `Back Exercise`, `Abs Exercise`)
   - Each routine card displays:
     - Routine name + category/custom pill
     - Compact list of exercises (first 4 + `+N more`)
     - Action menu (`Edit`, `Duplicate`, `Delete` for custom routines)
     - Prominent full-width **`Start Routine`** button (`>= 48px` height).
4. **Custom Routine Builder Modal / Drawer (`RoutineEditorModal.tsx`):**
   - Routine name input + default between-exercise rest timer (`sec`).
   - Selected exercises list with:
     - Up/Down reorder buttons (and an optional **"Sort Easy → Hard"** quick-sort button!)
     - Configurable `Sets`, `Target Reps` (or `Sec` for time-based exercises), and `Set Rest (s)`
     - Remove exercise button
   - **Exercise Picker Sheet (`ExercisePickerModal.tsx`):**
     - Search bar
     - Category tabs: `All | Legs | Abs | Upper Body | Back`
     - Equipment filter chips: `All | Dumbbell | Bodyweight`
     - Exercises displayed in **Easy → Hard** order with difficulty badge (`Easy`, `Med`, `Hard`) and equipment badge (`DB` / `BW`).
     - Multi-select checkboxes + `"Add Selected (N)"` button.

## Navigation Flow
- Clicking **`Start Routine`** calls `POST /api/sessions` (scaffolded cleanly now or wired in Step 4—at minimum create the `POST /api/sessions` endpoint here so clicking **Start Routine** navigates directly to `/exercise/:sessionId`).

## Verification & Acceptance Criteria
- [ ] All 4 preset routines render on the Workout page with their exercises in Easy → Hard order.
- [ ] Creating a custom routine with mixed Dumbbell + Bodyweight + Time-based (`Plank`) exercises persists across page reloads.
- [ ] Editing, reordering, duplicating, and deleting custom routines all work without console errors.
- [ ] Exercise picker filters accurately by category (`Legs`, `Abs`, `Upper Body`, `Back`), equipment, and search text.
- [ ] Mobile layout at `375px` has zero horizontal overflow.
- [ ] `bun run typecheck && bun run build` passes.

## Handoff
Update `PROGRESS.md`, commit your work, and report `DONE` to the **Telegram gateway**.
