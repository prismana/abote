import { Hono } from "hono";
import { z } from "zod";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { exercises, routineExercises, routines, workoutSessions } from "../db/schema";
import type { ActiveSessionResponse, StartSessionInput, WorkoutSession } from "../../shared/types";

const StartSessionSchema = z.object({
  routineId: z.number().int().positive(),
});

export const sessionsRoute = new Hono();

/** GET /api/sessions/active — lets the Workout page show the resume banner. */
sessionsRoute.get("/active", (c) => {
  const session = db
    .select()
    .from(workoutSessions)
    .where(eq(workoutSessions.status, "in_progress"))
    .orderBy(desc(workoutSessions.startedAt))
    .get();

  const body: ActiveSessionResponse = { session: session ?? null };
  return c.json(body, 200);
});

/** POST /api/sessions — start a workout from a routine; returns the new session. */
sessionsRoute.post("/", async (c) => {
  const json = await c.req.json().catch(() => null);
  const parsed = StartSessionSchema.safeParse(json);
  if (!parsed.success) {
    return c.json({ error: "invalid_payload", message: "routineId is required", details: parsed.error.flatten() }, 400);
  }

  const routine = db.select().from(routines).where(eq(routines.id, parsed.data.routineId)).get();
  if (!routine) return c.json({ error: "not_found", message: "Routine not found" }, 404);

  const entries = db
    .select({ entry: routineExercises })
    .from(routineExercises)
    .innerJoin(exercises, eq(exercises.id, routineExercises.exerciseId))
    .where(eq(routineExercises.routineId, routine.id))
    .orderBy(asc(routineExercises.position))
    .all();

  if (entries.length === 0) {
    return c.json({ error: "empty_routine", message: "Add at least one exercise before starting" }, 400);
  }

  const session = db.transaction((tx) => {
    // Only one workout may be in progress at a time.
    tx.update(workoutSessions)
      .set({ status: "discarded", finishedAt: Date.now() })
      .where(eq(workoutSessions.status, "in_progress"))
      .run();

    const row = tx
      .insert(workoutSessions)
      .values({
        routineId: routine.id,
        routineName: routine.name,
        status: "in_progress",
        startedAt: Date.now(),
        durationSec: 0,
        totalVolumeKg: 0,
        totalReps: 0,
      })
      .returning()
      .get();
    if (!row) throw new Error("session insert returned no row");
    return row;
  });

  const body: { session: WorkoutSession; input: StartSessionInput } = {
    session,
    input: { routineId: routine.id },
  };
  return c.json(body, 201);
});
