import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import type { ExerciseCategory, Equipment, MuscleGroup, RoutineCategory, SessionStatus, TrackingType } from "../../shared/types";

const now = sql`(unixepoch() * 1000)`;

export const exercises = sqliteTable(
  "exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    category: text("category", { enum: ["legs", "abs", "upper_body", "back"] }).$type<ExerciseCategory>().notNull(),
    muscleGroup: text("muscle_group").$type<MuscleGroup>().notNull(),
    equipment: text("equipment", { enum: ["dumbbell", "bodyweight"] }).$type<Equipment>().notNull(),
    trackingType: text("tracking_type", { enum: ["weight_reps", "reps_only", "duration_sec"] })
      .$type<TrackingType>()
      .notNull(),
    difficultyRank: integer("difficulty_rank").notNull(),
    sortOrder: integer("sort_order").notNull(),
    defaultRestSec: integer("default_rest_sec").notNull().default(60),
    createdAt: integer("created_at").notNull().default(now),
  },
  (table) => [
    uniqueIndex("exercises_slug_unique").on(table.slug),
    index("exercises_category_order_idx").on(table.category, table.sortOrder),
  ],
);

export const routines = sqliteTable(
  "routines",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug"),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category", { enum: ["legs", "abs", "upper_body", "back", "custom"] }).$type<RoutineCategory>(),
    isPreset: integer("is_preset", { mode: "boolean" }).notNull().default(false),
    defaultExerciseRestSec: integer("default_exercise_rest_sec").notNull().default(90),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at").notNull().default(now),
  },
  (table) => [uniqueIndex("routines_slug_unique").on(table.slug)],
);

export const routineExercises = sqliteTable(
  "routine_exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    routineId: integer("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    targetSets: integer("target_sets").notNull().default(3),
    targetReps: integer("target_reps"),
    targetDurationSec: integer("target_duration_sec"),
    restSec: integer("rest_sec").notNull().default(60),
  },
  (table) => [
    index("routine_exercises_routine_idx").on(table.routineId, table.position),
    uniqueIndex("routine_exercises_unique_slot").on(table.routineId, table.position),
  ],
);

export const workoutSessions = sqliteTable(
  "workout_sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    routineId: integer("routine_id").references(() => routines.id, { onDelete: "set null" }),
    routineName: text("routine_name").notNull(),
    status: text("status", { enum: ["in_progress", "completed", "discarded"] }).$type<SessionStatus>().notNull().default("in_progress"),
    startedAt: integer("started_at").notNull(),
    finishedAt: integer("finished_at"),
    durationSec: integer("duration_sec").notNull().default(0),
    totalVolumeKg: real("total_volume_kg").notNull().default(0),
    totalReps: integer("total_reps").notNull().default(0),
    notes: text("notes"),
  },
  (table) => [index("workout_sessions_status_idx").on(table.status, table.startedAt)],
);

export const workoutSets = sqliteTable(
  "workout_sets",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id),
    exerciseOrder: integer("exercise_order").notNull(),
    setNumber: integer("set_number").notNull(),
    weightKg: real("weight_kg").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    durationSec: integer("duration_sec").notNull().default(0),
    isCompleted: integer("is_completed", { mode: "boolean" }).notNull().default(false),
    completedAt: integer("completed_at"),
  },
  (table) => [
    index("workout_sets_session_idx").on(table.sessionId, table.exerciseOrder, table.setNumber),
    index("workout_sets_exercise_idx").on(table.exerciseId),
  ],
);

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull().default(now),
});

export type ExerciseRow = typeof exercises.$inferSelect;
export type NewExerciseRow = typeof exercises.$inferInsert;
export type RoutineRow = typeof routines.$inferSelect;
export type NewRoutineRow = typeof routines.$inferInsert;
export type RoutineExerciseRow = typeof routineExercises.$inferSelect;
export type NewRoutineExerciseRow = typeof routineExercises.$inferInsert;
export type WorkoutSessionRow = typeof workoutSessions.$inferSelect;
export type NewWorkoutSessionRow = typeof workoutSessions.$inferInsert;
export type WorkoutSetRow = typeof workoutSets.$inferSelect;
export type NewWorkoutSetRow = typeof workoutSets.$inferInsert;
