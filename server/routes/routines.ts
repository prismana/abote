import { Hono } from "hono";
import { z } from "zod";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { exercises, routineExercises, routines } from "../db/schema";
import type { Exercise, RoutineDetail, RoutineExercise, RoutineSummary } from "../../shared/types";

const ExerciseInputSchema = z.object({
  exerciseId: z.number().int().positive(),
  targetSets: z.number().int().min(1).max(20),
  targetReps: z.number().int().min(1).max(500).nullable().default(null),
  targetDurationSec: z.number().int().min(1).max(3600).nullable().default(null),
  restSec: z.number().int().min(0).max(900),
});

const RoutineInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300).nullable().optional(),
  defaultExerciseRestSec: z.number().int().min(0).max(900).default(90),
  exercises: z.array(ExerciseInputSchema).min(1).max(30),
});

type RoutineInput = z.infer<typeof RoutineInputSchema>;

export const routinesRoute = new Hono();

function buildSummaries(): RoutineSummary[] {
  const routineRows = db.select().from(routines).orderBy(desc(routines.isPreset), asc(routines.id)).all();
  if (routineRows.length === 0) return [];

  const ids = routineRows.map((row) => row.id);
  const entryRows = db
    .select({
      routineId: routineExercises.routineId,
      exerciseId: routineExercises.exerciseId,
      position: routineExercises.position,
      targetSets: routineExercises.targetSets,
      name: exercises.name,
      difficultyRank: exercises.difficultyRank,
      equipment: exercises.equipment,
      trackingType: exercises.trackingType,
    })
    .from(routineExercises)
    .innerJoin(exercises, eq(exercises.id, routineExercises.exerciseId))
    .where(inArray(routineExercises.routineId, ids))
    .orderBy(asc(routineExercises.routineId), asc(routineExercises.position))
    .all();

  return routineRows.map((routine) => {
    const entries = entryRows.filter((entry) => entry.routineId === routine.id);
    return {
      ...routine,
      exerciseCount: entries.length,
      estimatedSets: entries.reduce((sum, entry) => sum + entry.targetSets, 0),
      preview: entries.slice(0, 4).map((entry) => ({
        exerciseId: entry.exerciseId,
        name: entry.name,
        difficultyRank: entry.difficultyRank,
        equipment: entry.equipment,
        trackingType: entry.trackingType,
      })),
    };
  });
}

function buildDetail(routineId: number): RoutineDetail | null {
  const routine = db.select().from(routines).where(eq(routines.id, routineId)).get();
  if (!routine) return null;

  const rows = db
    .select({ entry: routineExercises, exercise: exercises })
    .from(routineExercises)
    .innerJoin(exercises, eq(exercises.id, routineExercises.exerciseId))
    .where(eq(routineExercises.routineId, routineId))
    .orderBy(asc(routineExercises.position))
    .all();

  const list: Array<RoutineExercise & { exercise: Exercise }> = rows.map((row) => ({
    ...row.entry,
    exercise: row.exercise,
  }));

  return { ...routine, exercises: list };
}

function replaceEntries(routineId: number, entries: RoutineInput["exercises"]): void {
  db.transaction((tx) => {
    tx.delete(routineExercises).where(eq(routineExercises.routineId, routineId)).run();
    entries.forEach((entry, index) => {
      tx.insert(routineExercises)
        .values({
          routineId,
          exerciseId: entry.exerciseId,
          position: index + 1,
          targetSets: entry.targetSets,
          targetReps: entry.targetReps,
          targetDurationSec: entry.targetDurationSec,
          restSec: entry.restSec,
        })
        .run();
    });
  });
}

function unknownExerciseIds(entries: RoutineInput["exercises"]): number[] {
  const ids = [...new Set(entries.map((entry) => entry.exerciseId))];
  const found = db.select({ id: exercises.id }).from(exercises).where(inArray(exercises.id, ids)).all();
  const known = new Set(found.map((row) => row.id));
  return ids.filter((id) => !known.has(id));
}

/** GET /api/routines — presets first, each with counts + ordered preview. */
routinesRoute.get("/", (c) => {
  return c.json({ routines: buildSummaries() }, 200);
});

/** GET /api/routines/:id */
routinesRoute.get("/:id", (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "invalid_id", message: "Routine id must be a positive integer" }, 400);
  }

  const detail = buildDetail(id);
  if (!detail) return c.json({ error: "not_found", message: "Routine not found" }, 404);
  return c.json({ routine: detail }, 200);
});

/** POST /api/routines — create a custom routine. */
routinesRoute.post("/", async (c) => {
  const json = await c.req.json().catch(() => null);
  const parsed = RoutineInputSchema.safeParse(json);
  if (!parsed.success) {
    return c.json({ error: "invalid_payload", message: "Invalid routine payload", details: parsed.error.flatten() }, 400);
  }

  const missing = unknownExerciseIds(parsed.data.exercises);
  if (missing.length > 0) {
    return c.json({ error: "invalid_payload", message: `Unknown exercise ids: ${missing.join(", ")}` }, 400);
  }

  const timestamp = Date.now();
  const created = db.transaction((tx) => {
    const row = tx
      .insert(routines)
      .values({
        slug: null,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        category: "custom",
        isPreset: false,
        defaultExerciseRestSec: parsed.data.defaultExerciseRestSec,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .returning({ id: routines.id })
      .get();

    if (!row) throw new Error("insert returned no row");
    return row.id;
  });

  replaceEntries(created, parsed.data.exercises);

  const detail = buildDetail(created);
  if (!detail) return c.json({ error: "internal_error", message: "Routine vanished after create" }, 500);
  return c.json({ routine: detail }, 201);
});

/** PUT /api/routines/:id — update metadata + entries (custom routines only). */
routinesRoute.put("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "invalid_id", message: "Routine id must be a positive integer" }, 400);
  }

  const existing = db.select().from(routines).where(eq(routines.id, id)).get();
  if (!existing) return c.json({ error: "not_found", message: "Routine not found" }, 404);
  if (existing.isPreset) {
    return c.json({ error: "preset_readonly", message: "Preset routines are read-only — duplicate it first" }, 403);
  }

  const json = await c.req.json().catch(() => null);
  const parsed = RoutineInputSchema.safeParse(json);
  if (!parsed.success) {
    return c.json({ error: "invalid_payload", message: "Invalid routine payload", details: parsed.error.flatten() }, 400);
  }

  const missing = unknownExerciseIds(parsed.data.exercises);
  if (missing.length > 0) {
    return c.json({ error: "invalid_payload", message: `Unknown exercise ids: ${missing.join(", ")}` }, 400);
  }

  db.update(routines)
    .set({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      defaultExerciseRestSec: parsed.data.defaultExerciseRestSec,
      updatedAt: Date.now(),
    })
    .where(eq(routines.id, id))
    .run();

  replaceEntries(id, parsed.data.exercises);

  const detail = buildDetail(id);
  if (!detail) return c.json({ error: "internal_error", message: "Routine vanished after update" }, 500);
  return c.json({ routine: detail }, 200);
});

/** DELETE /api/routines/:id — custom routines only. */
routinesRoute.delete("/:id", (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "invalid_id", message: "Routine id must be a positive integer" }, 400);
  }

  const existing = db.select().from(routines).where(eq(routines.id, id)).get();
  if (!existing) return c.json({ error: "not_found", message: "Routine not found" }, 404);
  if (existing.isPreset) {
    return c.json({ error: "preset_readonly", message: "Preset routines cannot be deleted — duplicate it instead" }, 403);
  }

  db.delete(routines).where(eq(routines.id, id)).run();
  return c.json({ ok: true }, 200);
});

/** POST /api/routines/:id/duplicate — preset (or custom) -> new custom routine. */
routinesRoute.post("/:id/duplicate", (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "invalid_id", message: "Routine id must be a positive integer" }, 400);
  }

  const source = buildDetail(id);
  if (!source) return c.json({ error: "not_found", message: "Routine not found" }, 404);

  const timestamp = Date.now();
  const newId = db.transaction((tx) => {
    const row = tx
      .insert(routines)
      .values({
        slug: null,
        name: `${source.name} (Copy)`.slice(0, 60),
        description: source.description,
        category: "custom",
        isPreset: false,
        defaultExerciseRestSec: source.defaultExerciseRestSec,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .returning({ id: routines.id })
      .get();
    if (!row) throw new Error("insert returned no row");
    return row.id;
  });

  replaceEntries(
    newId,
    source.exercises.map((entry) => ({
      exerciseId: entry.exerciseId,
      targetSets: entry.targetSets,
      targetReps: entry.targetReps,
      targetDurationSec: entry.targetDurationSec,
      restSec: entry.restSec,
    })),
  );

  const detail = buildDetail(newId);
  if (!detail) return c.json({ error: "internal_error", message: "Duplicate failed" }, 500);
  return c.json({ routine: detail }, 201);
});
