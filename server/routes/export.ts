import { Hono } from "hono";
import { asc } from "drizzle-orm";
import { db } from "../db";
import { exercises, routineExercises, routines, workoutSessions, workoutSets } from "../db/schema";

export const exportRoute = new Hono();

/**
 * GET /api/export — full JSON snapshot for offline backup.
 * Includes every routine (preset + custom) with its ordered entries, plus all
 * sessions (completed/discarded/in-progress) with their sets.
 */
exportRoute.get("/", (c) => {
  const routineRows = db.select().from(routines).orderBy(asc(routines.id)).all();
  const entryRows = db.select().from(routineExercises).orderBy(asc(routineExercises.routineId), asc(routineExercises.position)).all();
  const exerciseRows = db.select().from(exercises).all();
  const sessionRows = db.select().from(workoutSessions).orderBy(asc(workoutSessions.startedAt)).all();
  const setRows = db.select().from(workoutSets).orderBy(asc(workoutSets.sessionId), asc(workoutSets.exerciseOrder), asc(workoutSets.setNumber)).all();

  const exerciseBySlug = new Map(exerciseRows.map((row) => [row.id, row.slug]));

  const payload = {
    app: "workout-tracker",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    counts: {
      routines: routineRows.length,
      sessions: sessionRows.length,
      sets: setRows.length,
      exercises: exerciseRows.length,
    },
    exercises: exerciseRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      muscleGroup: row.muscleGroup,
      equipment: row.equipment,
      trackingType: row.trackingType,
      difficultyRank: row.difficultyRank,
      sortOrder: row.sortOrder,
      defaultRestSec: row.defaultRestSec,
    })),
    routines: routineRows.map((routine) => ({
      ...routine,
      exercises: entryRows
        .filter((entry) => entry.routineId === routine.id)
        .map((entry) => ({
          exerciseSlug: exerciseBySlug.get(entry.exerciseId) ?? null,
          exerciseId: entry.exerciseId,
          position: entry.position,
          targetSets: entry.targetSets,
          targetReps: entry.targetReps,
          targetDurationSec: entry.targetDurationSec,
          restSec: entry.restSec,
        })),
    })),
    sessions: sessionRows.map((session) => ({
      ...session,
      sets: setRows
        .filter((set) => set.sessionId === session.id)
        .map((set) => ({
          exerciseSlug: exerciseBySlug.get(set.exerciseId) ?? null,
          exerciseId: set.exerciseId,
          exerciseOrder: set.exerciseOrder,
          setNumber: set.setNumber,
          weightKg: set.weightKg,
          reps: set.reps,
          durationSec: set.durationSec,
          isCompleted: set.isCompleted,
          completedAt: set.completedAt,
        })),
    })),
  };

  const filename = `workout-backup-${new Date().toISOString().slice(0, 10)}.json`;
  c.header("Content-Disposition", `attachment; filename="${filename}"`);
  c.header("Content-Type", "application/json; charset=utf-8");
  return c.body(JSON.stringify(payload, null, 2), 200);
});
