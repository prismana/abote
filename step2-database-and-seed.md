# Step 2: SQLite Schema, Migrations & Exercise Library Seeding

## Objective
Set up `bun:sqlite` + Drizzle ORM with a clean relational schema covering exercises, routines, active/completed workout sessions, sets, and app settings. Create an idempotent seeder containing all **54 exercises** categorized into `Legs`, `Abs`, `Upper Body`, and `Back` ordered **Easy → Hard**, plus 4 default preset routines.

## Prerequisites
- Step 1 completed and verified.

## Database Schema (`server/db/schema.ts`)

Enable SQLite WAL mode and foreign keys (`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`) on connection open in `server/db/index.ts`.

### Tables
1. **`exercises`**
   - `id`: integer primary key autoincrement
   - `slug`: text unique not null (for idempotent upsert)
   - `name`: text not null
   - `category`: text not null — enum: `'legs' | 'abs' | 'upper_body' | 'back'`
   - `muscleGroup`: text not null (e.g., `'quadriceps'`, `'glutes'`, `'chest'`, `'biceps'`, `'lats'`, `'core'`)
   - `equipment`: text not null — enum: `'dumbbell' | 'bodyweight'`
   - `trackingType`: text not null — enum: `'weight_reps' | 'reps_only' | 'duration_sec'`
   - `difficultyRank`: integer not null (`1` = Easy, `2` = Medium, `3` = Hard)
   - `sortOrder`: integer not null (strict Easy → Hard ordering within each category)
   - `defaultRestSec`: integer not null default `60`
   - `createdAt`: integer (unix ms)

2. **`routines`**
   - `id`: integer primary key autoincrement
   - `slug`: text unique (nullable for user-created custom routines)
   - `name`: text not null
   - `description`: text
   - `category`: text (`'legs' | 'abs' | 'upper_body' | 'back' | 'custom'`)
   - `isPreset`: boolean/integer not null default `0`
   - `defaultExerciseRestSec`: integer not null default `90`
   - `createdAt`: integer not null
   - `updatedAt`: integer not null

3. **`routine_exercises`**
   - `id`: integer primary key autoincrement
   - `routineId`: integer not null references `routines.id` on delete cascade
   - `exerciseId`: integer not null references `exercises.id` on delete cascade
   - `position`: integer not null (order inside the routine)
   - `targetSets`: integer not null default `3`
   - `targetReps`: integer (nullable for `duration_sec`)
   - `targetDurationSec`: integer (nullable for rep-based)
   - `restSec`: integer not null default `60`

4. **`workout_sessions`**
   - `id`: integer primary key autoincrement
   - `routineId`: integer references `routines.id` on delete set null
   - `routineName`: text not null (snapshot in case routine is renamed/deleted)
   - `status`: text not null — `'in_progress' | 'completed' | 'discarded'`
   - `startedAt`: integer not null (unix ms)
   - `finishedAt`: integer (unix ms, nullable)
   - `durationSec`: integer not null default `0`
   - `totalVolumeKg`: real not null default `0`
   - `totalReps`: integer not null default `0`
   - `notes`: text

5. **`workout_sets`**
   - `id`: integer primary key autoincrement
   - `sessionId`: integer not null references `workout_sessions.id` on delete cascade
   - `exerciseId`: integer not null references `exercises.id`
   - `exerciseOrder`: integer not null
   - `setNumber`: integer not null
   - `weightKg`: real not null default `0`
   - `reps`: integer not null default `0`
   - `durationSec`: integer not null default `0`
   - `isCompleted`: integer not null default `0`
   - `completedAt`: integer (unix ms, nullable)

6. **`app_settings`** (for user preferences & future PIN upscale metadata)
   - `key`: text primary key
   - `value`: text not null
   - `updatedAt`: integer not null

## Exact Exercise Seed Dataset (`server/db/seed.ts`)

Seed all **54 exercises** idempotently (upsert by `slug`). Within each category, `sortOrder` MUST progress strictly from **Easy → Hard** (`1..N`):

### Legs (19 exercises, Easy → Hard)
1. Bird Dog (`bodyweight`, `glutes`, `reps_only`, diff 1)
2. Fire Hydrant (`bodyweight`, `glutes`, `reps_only`, diff 1)
3. Glute Kickback on Floor (`bodyweight`, `glutes`, `reps_only`, diff 1)
4. Lateral Leg Raises (`bodyweight`, `glutes`, `reps_only`, diff 1)
5. Glute Bridge (`bodyweight`, `glutes`, `reps_only`, diff 1)
6. Standing Calf Raise (`bodyweight`, `calves`, `reps_only`, diff 1)
7. Squat (`bodyweight`, `quadriceps`, `reps_only`, diff 1)
8. Lunge (`bodyweight`, `quadriceps`, `reps_only`, diff 2)
9. Lateral Lunge (`bodyweight`, `quadriceps`, `reps_only`, diff 2)
10. Single-Leg Glute Bridge (`bodyweight`, `glutes`, `reps_only`, diff 2)
11. Single-Leg Standing Calf Raise (`bodyweight`, `calves`, `reps_only`, diff 2)
12. Standing Calf Raise (Dumbbell) (`dumbbell`, `calves`, `weight_reps`, diff 2)
13. Goblet Squat (Dumbbell) (`dumbbell`, `quadriceps`, `weight_reps`, diff 2)
14. Squat (Dumbbell) (`dumbbell`, `quadriceps`, `weight_reps`, diff 2)
15. Lunge (Dumbbell) (`dumbbell`, `quadriceps`, `weight_reps`, diff 2)
16. Reverse Lunge (Dumbbell) (`dumbbell`, `quadriceps`, `weight_reps`, diff 3)
17. Jump Squat (`bodyweight`, `quadriceps`, `reps_only`, diff 3)
18. Romanian Deadlift (Dumbbell) (`dumbbell`, `hamstrings`, `weight_reps`, diff 3)
19. Deadlift (Dumbbell) (`dumbbell`, `glutes`, `weight_reps`, diff 3)

### Abs (11 exercises, Easy → Hard)
1. Dead Bug (`bodyweight`, `core`, `reps_only`, diff 1)
2. Heel Taps (`bodyweight`, `obliques`, `reps_only`, diff 1)
3. Crunch (`bodyweight`, `abs`, `reps_only`, diff 1)
4. Plank (`bodyweight`, `core`, `duration_sec`, diff 1, default target 45s)
5. Toe Touch (`bodyweight`, `abs`, `reps_only`, diff 2)
6. Lying Knee Raise (`bodyweight`, `lower_abs`, `reps_only`, diff 2)
7. Bicycle Crunch (`bodyweight`, `obliques`, `reps_only`, diff 2)
8. Flutter Kicks (`bodyweight`, `lower_abs`, `reps_only`, diff 2)
9. Ab Scissors (`bodyweight`, `lower_abs`, `reps_only`, diff 3)
10. Lying Leg Raise (`bodyweight`, `lower_abs`, `reps_only`, diff 3)
11. V-Up (`bodyweight`, `abs`, `reps_only`, diff 3)

### Upper Body (19 exercises, Easy → Hard)
1. Floor Triceps Dip (`bodyweight`, `triceps`, `reps_only`, diff 1)
2. Bicep Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 1)
3. Hammer Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 1)
4. Cross-Body Hammer Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 1)
5. Pinwheel Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 1)
6. Concentration Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 2)
7. Waiter Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 2)
8. Reverse Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 2)
9. Zottman Curl (Dumbbell) (`dumbbell`, `biceps`, `weight_reps`, diff 2)
10. Front Raise (Dumbbell) (`dumbbell`, `shoulders`, `weight_reps`, diff 2)
11. Lateral Raise (Dumbbell) (`dumbbell`, `shoulders`, `weight_reps`, diff 2)
12. Triceps Extension (Dumbbell) (`dumbbell`, `triceps`, `weight_reps`, diff 2)
13. Upright Row (Dumbbell) (`dumbbell`, `shoulders`, `weight_reps`, diff 2)
14. Floor Press (Dumbbell) (`dumbbell`, `chest`, `weight_reps`, diff 2)
15. Shoulder Press (Dumbbell, Seated) (`dumbbell`, `shoulders`, `weight_reps`, diff 2)
16. Overhead Press (Dumbbell, Standing) (`dumbbell`, `shoulders`, `weight_reps`, diff 3)
17. Push-Ups (`bodyweight`, `chest`, `reps_only`, diff 2)
18. Diamond Push-Up (`bodyweight`, `triceps`, `reps_only`, diff 3)
19. Pike Push-Up (`bodyweight`, `shoulders`, `reps_only`, diff 3)

### Back (5 exercises, Easy → Hard)
1. Shrug (Dumbbell) (`dumbbell`, `traps`, `weight_reps`, diff 1)
2. Rear Delt Reverse Fly (Dumbbell) (`dumbbell`, `rear_delts`, `weight_reps`, diff 2)
3. Dumbbell Row (Dumbbell) (`dumbbell`, `lats`, `weight_reps`, diff 2)
4. Bent-Over Row (Dumbbell) (`dumbbell`, `upper_back`, `weight_reps`, diff 3)
5. Dead Hang (`bodyweight`, `lats`, `duration_sec`, diff 3, default target 30s)

## Preset Routines to Seed (4 defaults)
Create 4 preset routines (`isPreset = 1`), each ordered Easy → Hard:
1. **Leg Exercise** (`slug: "preset-legs"`) — curated balanced leg progression (or all 19, default to a practical 6–8 exercise progression e.g., Glute Bridge, Squat, Lunge, Goblet Squat (DB), Reverse Lunge (DB), Romanian Deadlift (DB), Standing Calf Raise (DB) — PLUS allow users to view/add any of the 19 from the library).
2. **Upper Exercise** (`slug: "preset-upper"`) — Floor Triceps Dip, Bicep Curl (DB), Lateral Raise (DB), Floor Press (DB), Overhead Press (DB, Standing), Push-Ups, Diamond Push-Up.
3. **Back Exercise** (`slug: "preset-back"`) — all 5 Back exercises (Shrug → Rear Delt Reverse Fly → Dumbbell Row → Bent-Over Row → Dead Hang).
4. **Abs Exercise** (`slug: "preset-abs"`) — Dead Bug, Crunch, Plank, Bicycle Crunch, Lying Leg Raise, V-Up.

## Scripts & Auto-Init
Add to `package.json`:
- `db:generate`: `bunx drizzle-kit generate`
- `db:migrate`: `bun server/db/migrate.ts`
- `db:seed`: `bun server/db/seed.ts`
Ensure server startup automatically creates `data/` if missing, runs pending migrations, and runs the idempotent seed when `exercises` count is 0.

## Verification & Acceptance Criteria
- [ ] Running `bun run db:migrate && bun run db:seed` creates `data/workout.db` cleanly.
- [ ] Running `bun run db:seed` a second time produces zero duplicates (`exercises` count === `54`, `routines` count === `4`).
- [ ] SQL check confirms counts by category: `legs=19`, `abs=11`, `upper_body=19`, `back=5`.
- [ ] `bun run typecheck` passes with 0 errors.

## Handoff
Update `PROGRESS.md`, commit your work, and report `DONE` to the **Telegram gateway**.