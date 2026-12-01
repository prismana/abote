import { Hono } from "hono";
import { z } from "zod";
import { and, asc, desc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { db } from "../db";
import { exercises, routineExercises, routines, workoutSessions, workoutSets } from "../db/schema";
import type {
  ActiveSessionResponse,
  PreviousSet,
  SessionDetail,
  SessionExercise,
  SessionSet,
  WorkoutSession,
} from "../../shared/types";

const StartSessionSchema = z.object({
  routineId: z.number().int().positive(),
});

const SetSchema = z.object({
  exerciseId: z.number().int().positive(),
  exerciseOrder: z.number().int().min(0).max(100),
  setNumber: z.number().int().min(1).max(50),
  weightKg: z.number().min(0).max(1000),
  reps: z.number().int().min(0).max(1000),
  durationSec: z.number().int().min(0).max(3600),
  isCompleted: z.boolean(),
});

const SyncSchema = z.object({
  sets: z.array(SetSchema).min(1).max(400),
});

const FinishSchema = z.object({
  notes: z.string().trim().max(500).nullable().optional(),
});

export const sessionsRoute = new Hono();

function parseId(raw: string | undefined): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Most recent completed sets for an exercise, excluding the current session. */
function previousSetsFor(exerciseId: number, session: { id: number; startedAt: number }): PreviousSet[] {
  const priorSession = db
    .select({ id: workoutSessions.id })
    .from(workoutSessions)
    .innerJoin(workoutSets, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSessions.status, "completed"),
        eq(workoutSets.exerciseId, exerciseId),
        eq(workoutSets.isCompleted, true),
        ne(workoutSessions.id, session.id),
        lt(workoutSessions.startedAt, session.startedAt),
      ),
    )
    .orderBy(desc(workoutSessions.startedAt))
    .limit(1)
    .get();

  if (!priorSession) return [];

  return db
    .select({
      setNumber: workoutSets.setNumber,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      durationSec: workoutSets.durationSec,
    })
    .from(workoutSets)
    .where(and(eq(workoutSets.sessionId, priorSession.id), eq(workoutSets.exerciseId, exerciseId), eq(workoutSets.isCompleted, true)))
    .orderBy(asc(workoutSets.setNumber))
    .all();
}

/** Full session payload: exercises (in order) + sets + previous performance. */
export function buildSessionDetail(session: WorkoutSession): SessionDetail {
  const setRows = db
    .select()
    .from(workoutSets)
    .where(eq(workoutSets.sessionId, session.id))
    .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setNumber))
    .all();

  const routine = session.routineId ? db.select().from(routines).where(eq(routines.id, session.routineId)).get() : undefined;

  const exerciseIds = [...new Set(setRows.map((row) => row.exerciseId))];
  const exerciseRows = exerciseIds.length > 0 ? db.select().from(exercises).where(inArray(exercises.id, exerciseIds)).all() : [];
  const exerciseById = new Map(exerciseRows.map((row) => [row.id, row]));

  const planRows = session.routineId
    ? db.select().from(routineExercises).where(eq(routineExercises.routineId, session.routineId)).all()
    : [];
  const planByPosition = new Map(planRows.map((row) => [row.position, row]));

  const orders = [...new Set(setRows.map((row) => row.exerciseOrder))].sort((a, b) => a - b);

  const exercisesOut: SessionExercise[] = [];
  for (const order of orders) {
    const rows = setRows.filter((row) => row.exerciseOrder === order);
    const first = rows[0];
    if (!first) continue;
    const exercise = exerciseById.get(first.exerciseId);
    if (!exercise) continue;

    const plan = planByPosition.get(order);
    const sets: SessionSet[] = rows.map((row) => ({
      id: row.id,
      sessionId: row.sessionId,
      exerciseId: row.exerciseId,
      exerciseOrder: row.exerciseOrder,
      setNumber: row.setNumber,
      weightKg: row.weightKg,
      reps: row.reps,
      durationSec: row.durationSec,
      isCompleted: row.isCompleted,
      completedAt: row.completedAt,
    }));

    exercisesOut.push({
      exerciseId: exercise.id,
      position: order,
      exercise,
      targetSets: plan?.targetSets ?? sets.length,
      targetReps: plan?.targetReps ?? (exercise.trackingType === "duration_sec" ? null : 10),
      targetDurationSec: plan?.targetDurationSec ?? (exercise.trackingType === "duration_sec" ? 45 : null),
      restSec: plan?.restSec ?? exercise.defaultRestSec,
      sets,
      previousSets: previousSetsFor(exercise.id, session),
    });
  }

  return { ...session, defaultExerciseRestSec: routine?.defaultExerciseRestSec ?? 90, exercises: exercisesOut };
}

function getSessionOrNull(id: number): WorkoutSession | null {
  return db.select().from(workoutSessions).where(eq(workoutSessions.id, id)).get() ?? null;
}

/** GET /api/sessions/active — current in-progress session with full detail. */
sessionsRoute.get("/active", (c) => {
  const row = db
    .select()
    .from(workoutSessions)
    .where(eq(workoutSessions.status, "in_progress"))
    .orderBy(desc(workoutSessions.startedAt))
    .get();

  if (!row) {
    const empty: ActiveSessionResponse = { session: null };
    return c.json(empty, 200);
  }

  const body: { session: SessionDetail } = { session: buildSessionDetail(row) };
  return c.json(body, 200);
});

/** GET /api/sessions/:id */
sessionsRoute.get("/:id", (c) => {
  const id = parseId(c.req.param("id"));
  if (id === null) return c.json({ error: "invalid_id", message: "Session id must be a positive integer" }, 400);

  const session = getSessionOrNull(id);
  if (!session) return c.json({ error: "not_found", message: "Session not found" }, 404);

  const body: { session: SessionDetail } = { session: buildSessionDetail(session) };
  return c.json(body, 200);
});

/** POST /api/sessions — start from a routine and prefill its sets. */
sessionsRoute.post("/", async (c) => {
  const json = await c.req.json().catch(() => null);
  const parsed = StartSessionSchema.safeParse(json);
  if (!parsed.success) {
    return c.json({ error: "invalid_payload", message: "routineId is required", details: parsed.error.flatten() }, 400);
  }

  const routine = db.select().from(routines).where(eq(routines.id, parsed.data.routineId)).get();
  if (!routine) return c.json({ error: "not_found", message: "Routine not found" }, 404);

  const plan = db
    .select({ entry: routineExercises, exercise: exercises })
    .from(routineExercises)
    .innerJoin(exercises, eq(exercises.id, routineExercises.exerciseId))
    .where(eq(routineExercises.routineId, routine.id))
    .orderBy(asc(routineExercises.position))
    .all();

  if (plan.length === 0) {
    return c.json({ error: "empty_routine", message: "Add at least one exercise before starting" }, 400);
  }

  const sessionId = db.transaction((tx) => {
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
      .returning({ id: workoutSessions.id })
      .get();
    if (!row) throw new Error("session insert returned no row");

    for (const { entry, exercise } of plan) {
      const setCount = Math.max(1, entry.targetSets);
      for (let setNumber = 1; setNumber <= setCount; setNumber += 1) {
        tx.insert(workoutSets)
          .values({
            sessionId: row.id,
            exerciseId: exercise.id,
            exerciseOrder: entry.position,
            setNumber,
            weightKg: 0,
            reps: entry.targetReps ?? 0,
            durationSec: entry.targetDurationSec ?? 0,
            isCompleted: false,
          })
          .run();
      }
    }

    return row.id;
  });

  const session = getSessionOrNull(sessionId);
  if (!session) return c.json({ error: "internal_error", message: "Session vanished after create" }, 500);

  const body: { session: SessionDetail } = { session: buildSessionDetail(session) };
  return c.json(body, 201);
});

/** PATCH /api/sessions/:id/sync — replace the session's set list while training. */
sessionsRoute.patch("/:id/sync", async (c) => {
  const id = parseId(c.req.param("id"));
  if (id === null) return c.json({ error: "invalid_id", message: "Session id must be a positive integer" }, 400);

  const session = getSessionOrNull(id);
  if (!session) return c.json({ error: "not_found", message: "Session not found" }, 404);
  if (session.status !== "in_progress") {
    return c.json({ error: "session_closed", message: "This session is no longer active" }, 409);
  }

  const json = await c.req.json().catch(() => null);
  const parsed = SyncSchema.safeParse(json);
  if (!parsed.success) {
    return c.json({ error: "invalid_payload", message: "Invalid set payload", details: parsed.error.flatten() }, 400);
  }

  const known = db.select({ id: exercises.id }).from(exercises).where(inArray(exercises.id, [...new Set(parsed.data.sets.map((set) => set.exerciseId))])).all();
  const knownIds = new Set(known.map((row) => row.id));
  const unknown = parsed.data.sets.filter((set) => !knownIds.has(set.exerciseId));
  if (unknown.length > 0) {
    return c.json({ error: "invalid_payload", message: "Unknown exercise in sets payload" }, 400);
  }

  const now = Date.now();
  db.transaction((tx) => {
    tx.delete(workoutSets).where(eq(workoutSets.sessionId, id)).run();
    for (const set of parsed.data.sets) {
      tx.insert(workoutSets)
        .values({
          sessionId: id,
          exerciseId: set.exerciseId,
          exerciseOrder: set.exerciseOrder,
          setNumber: set.setNumber,
          weightKg: set.weightKg,
          reps: set.reps,
          durationSec: set.durationSec,
          isCompleted: set.isCompleted,
          completedAt: set.isCompleted ? now : null,
        })
        .run();
    }
  });

  return c.json({ ok: true, savedAt: now }, 200);
});

/** POST /api/sessions/:id/finish — finalize totals and close the session. */
sessionsRoute.post("/:id/finish", async (c) => {
  const id = parseId(c.req.param("id"));
  if (id === null) return c.json({ error: "invalid_id", message: "Session id must be a positive integer" }, 400);

  const session = getSessionOrNull(id);
  if (!session) return c.json({ error: "not_found", message: "Session not found" }, 404);
  if (session.status !== "in_progress") {
    return c.json({ error: "session_closed", message: "This session is already closed" }, 409);
  }

  const json = await c.req.json().catch(() => ({}));
  const parsed = FinishSchema.safeParse(json ?? {});
  if (!parsed.success) {
    return c.json({ error: "invalid_payload", message: "Invalid notes", details: parsed.error.flatten() }, 400);
  }

  const totals = db
    .select({
      volume: sql<number>`coalesce(sum(case when ${workoutSets.isCompleted} = 1 then ${workoutSets.weightKg} * ${workoutSets.reps} else 0 end), 0)`,
      reps: sql<number>`coalesce(sum(case when ${workoutSets.isCompleted} = 1 then ${workoutSets.reps} else 0 end), 0)`,
      completedSets: sql<number>`coalesce(sum(case when ${workoutSets.isCompleted} = 1 then 1 else 0 end), 0)`,
    })
    .from(workoutSets)
    .where(eq(workoutSets.sessionId, id))
    .get();

  const finishedAt = Date.now();
  const durationSec = Math.max(0, Math.round((finishedAt - session.startedAt) / 1000));

  db.update(workoutSessions)
    .set({
      status: "completed",
      finishedAt,
      durationSec,
      totalVolumeKg: Number(totals?.volume ?? 0),
      totalReps: Number(totals?.reps ?? 0),
      notes: parsed.data.notes ?? session.notes,
    })
    .where(eq(workoutSessions.id, id))
    .run();

  const updated = getSessionOrNull(id);
  if (!updated) return c.json({ error: "internal_error", message: "Session vanished after finish" }, 500);

  const body: { session: SessionDetail; completedSets: number } = {
    session: buildSessionDetail(updated),
    completedSets: Number(totals?.completedSets ?? 0),
  };
  return c.json(body, 200);
});

/** DELETE /api/sessions/:id — discard (kept as history, removed from active). */
sessionsRoute.delete("/:id", (c) => {
  const id = parseId(c.req.param("id"));
  if (id === null) return c.json({ error: "invalid_id", message: "Session id must be a positive integer" }, 400);

  const session = getSessionOrNull(id);
  if (!session) return c.json({ error: "not_found", message: "Session not found" }, 404);

  db.update(workoutSessions)
    .set({ status: "discarded", finishedAt: Date.now() })
    .where(eq(workoutSessions.id, id))
    .run();

  return c.json({ ok: true }, 200);
});
