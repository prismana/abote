import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "../db";
import { exercises, workoutSessions, workoutSets } from "../db/schema";
import { buildSessionDetail } from "./sessions";
import type {
  CalendarDayEntry,
  CalendarResponse,
  HistoryExerciseSummary,
  HistoryItem,
  HistoryResponse,
  StatsDayCell,
  StatsRange,
  StatsSummary,
  TrackingType,
  WorkoutSession,
} from "../../shared/types";

const DAY_MS = 86_400_000;
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const SummaryQuery = z.object({
  range: z.enum(["week", "month", "all"]).default("week"),
  /** Minutes returned by Date#getTimezoneOffset (UTC - local). */
  tzOffset: z.coerce.number().int().min(-840).max(840).default(0),
});

const CalendarQuery = z.object({
  year: z.coerce.number().int().min(1970).max(2200),
  month: z.coerce.number().int().min(1).max(12),
  tzOffset: z.coerce.number().int().min(-840).max(840).default(0),
});

const HistoryQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
  tzOffset: z.coerce.number().int().min(-840).max(840).default(0),
});

/** Local date parts for an instant, given the client's UTC offset in minutes. */
function localParts(ms: number, tzOffset: number): { year: number; month: number; day: number; weekday: number } {
  const shifted = new Date(ms - tzOffset * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: (shifted.getUTCDay() + 6) % 7, // 0 = Monday
  };
}

/** UTC instant for local midnight of a calendar date. */
function localMidnight(year: number, month: number, day: number, tzOffset: number): number {
  return Date.UTC(year, month, day) + tzOffset * 60_000;
}

function dayKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function weekStartMs(nowMs: number, tzOffset: number): number {
  const parts = localParts(nowMs, tzOffset);
  return localMidnight(parts.year, parts.month, parts.day, tzOffset) - parts.weekday * DAY_MS;
}

function rangeWindow(range: StatsRange, nowMs: number, tzOffset: number): { startMs: number | null; endMs: number | null } {
  if (range === "all") return { startMs: null, endMs: null };
  if (range === "week") {
    const start = weekStartMs(nowMs, tzOffset);
    return { startMs: start, endMs: start + 7 * DAY_MS };
  }
  const parts = localParts(nowMs, tzOffset);
  const start = localMidnight(parts.year, parts.month, 1, tzOffset);
  const end = localMidnight(parts.year, parts.month + 1, 1, tzOffset);
  return { startMs: start, endMs: end };
}

function completedInWindow(startMs: number | null, endMs: number | null): WorkoutSession[] {
  const filters = [eq(workoutSessions.status, "completed")];
  if (startMs !== null) filters.push(gte(workoutSessions.finishedAt, startMs));
  if (endMs !== null) filters.push(lt(workoutSessions.finishedAt, endMs));
  return db
    .select()
    .from(workoutSessions)
    .where(and(...filters))
    .orderBy(desc(workoutSessions.finishedAt))
    .all();
}

/** Consecutive weeks (current one included) with at least one completed workout. */
function streakWeeks(nowMs: number, tzOffset: number): number {
  const rows = db
    .select({ finishedAt: workoutSessions.finishedAt })
    .from(workoutSessions)
    .where(eq(workoutSessions.status, "completed"))
    .all();

  const weeks = new Set<number>();
  for (const row of rows) {
    if (row.finishedAt === null) continue;
    weeks.add(weekStartMs(row.finishedAt, tzOffset));
  }

  let streak = 0;
  let cursor = weekStartMs(nowMs, tzOffset);
  while (weeks.has(cursor)) {
    streak += 1;
    cursor -= 7 * DAY_MS;
  }
  return streak;
}

function bestSetLabel(tracking: TrackingType, sets: Array<{ weightKg: number; reps: number; durationSec: number }>): string {
  if (sets.length === 0) return "—";
  if (tracking === "duration_sec") {
    const best = sets.reduce((max, set) => Math.max(max, set.durationSec), 0);
    return `${best}s`;
  }
  if (tracking === "weight_reps") {
    const best = sets.reduce((champion, set) => (set.weightKg * set.reps > champion.weightKg * champion.reps ? set : champion), sets[0]!);
    return best.weightKg > 0 ? `${best.weightKg}kg × ${best.reps}` : `${best.reps} reps`;
  }
  const best = sets.reduce((max, set) => Math.max(max, set.reps), 0);
  return `${best} reps`;
}

export const statsRoute = new Hono();

/** GET /api/stats/summary?range=week|month|all&tzOffset=0 */
statsRoute.get("/summary", (c) => {
  const parsed = SummaryQuery.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: "invalid_query", message: "Invalid stats filters", details: parsed.error.flatten() }, 400);
  }

  const { range, tzOffset } = parsed.data;
  const nowMs = Date.now();
  const { startMs, endMs } = rangeWindow(range, nowMs, tzOffset);
  const sessions = completedInWindow(startMs, endMs);

  const weekStart = weekStartMs(nowMs, tzOffset);
  const weekSessions = completedInWindow(weekStart, weekStart + 7 * DAY_MS);

  const currentWeekDays: StatsDayCell[] = Array.from({ length: 7 }, (_, index) => {
    const dayStart = weekStart + index * DAY_MS;
    const parts = localParts(dayStart, tzOffset);
    const sessionsOnDay = weekSessions.filter(
      (session) => session.finishedAt !== null && session.finishedAt >= dayStart && session.finishedAt < dayStart + DAY_MS,
    );
    return {
      date: dayKey(parts.year, parts.month, parts.day),
      label: DAY_LABELS[index] ?? "",
      hasWorkout: sessionsOnDay.length > 0,
      sessionCount: sessionsOnDay.length,
    };
  });

  const body: StatsSummary = {
    range,
    workoutsCount: sessions.length,
    totalDurationSec: sessions.reduce((sum, session) => sum + session.durationSec, 0),
    totalVolumeKg: Math.round(sessions.reduce((sum, session) => sum + session.totalVolumeKg, 0) * 10) / 10,
    totalReps: sessions.reduce((sum, session) => sum + session.totalReps, 0),
    activeDaysThisWeek: currentWeekDays.filter((day) => day.hasWorkout).length,
    streakWeeks: streakWeeks(nowMs, tzOffset),
    currentWeekDays,
  };

  return c.json(body, 200);
});

/** GET /api/stats/calendar?year=2026&month=12&tzOffset=0 */
statsRoute.get("/calendar", (c) => {
  const parsed = CalendarQuery.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: "invalid_query", message: "year and month are required", details: parsed.error.flatten() }, 400);
  }

  const { year, month, tzOffset } = parsed.data;
  const startMs = localMidnight(year, month - 1, 1, tzOffset);
  const endMs = localMidnight(year, month, 1, tzOffset);
  const sessions = completedInWindow(startMs, endMs);

  const byDate = new Map<string, CalendarDayEntry>();
  for (const session of sessions) {
    if (session.finishedAt === null) continue;
    const parts = localParts(session.finishedAt, tzOffset);
    const key = dayKey(parts.year, parts.month, parts.day);

    const existing = byDate.get(key) ?? {
      date: key,
      sessionIds: [],
      totalDurationSec: 0,
      totalVolumeKg: 0,
      routineNames: [],
    };
    existing.sessionIds.push(session.id);
    existing.totalDurationSec += session.durationSec;
    existing.totalVolumeKg = Math.round((existing.totalVolumeKg + session.totalVolumeKg) * 10) / 10;
    if (!existing.routineNames.includes(session.routineName)) existing.routineNames.push(session.routineName);
    byDate.set(key, existing);
  }

  const body: CalendarResponse = {
    year,
    month,
    days: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
  return c.json(body, 200);
});

/** GET /api/stats/history?date=YYYY-MM-DD&limit=20&offset=0 */
statsRoute.get("/history", (c) => {
  const parsed = HistoryQuery.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: "invalid_query", message: "Invalid history filters", details: parsed.error.flatten() }, 400);
  }

  const { date, limit, offset, tzOffset } = parsed.data;

  let startMs: number | null = null;
  let endMs: number | null = null;
  if (date) {
    const [year, month, day] = date.split("-").map(Number);
    if (!year || !month || !day || month < 1 || month > 12 || day < 1 || day > 31) {
      return c.json({ error: "invalid_query", message: "date must be a real YYYY-MM-DD date" }, 400);
    }
    // Reject dates that roll over (e.g. 2026-02-30).
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
      return c.json({ error: "invalid_query", message: "date must be a real YYYY-MM-DD date" }, 400);
    }
    startMs = localMidnight(year, month - 1, day, tzOffset);
    endMs = startMs + DAY_MS;
  }

  const filters = [eq(workoutSessions.status, "completed")];
  if (startMs !== null) filters.push(gte(workoutSessions.finishedAt, startMs));
  if (endMs !== null) filters.push(lt(workoutSessions.finishedAt, endMs));

  const totalRow = db
    .select({ count: sql<number>`count(*)` })
    .from(workoutSessions)
    .where(and(...filters))
    .get();
  const total = totalRow?.count ?? 0;

  const sessions = db
    .select()
    .from(workoutSessions)
    .where(and(...filters))
    .orderBy(desc(workoutSessions.finishedAt))
    .limit(limit)
    .offset(offset)
    .all();

  const sessionIds = sessions.map((session) => session.id);
  const setRows =
    sessionIds.length > 0
      ? db
          .select({ set: workoutSets, exercise: exercises })
          .from(workoutSets)
          .innerJoin(exercises, eq(exercises.id, workoutSets.exerciseId))
          .where(inArray(workoutSets.sessionId, sessionIds))
          .all()
      : [];

  const items: HistoryItem[] = sessions.map((session) => {
    const rows = setRows.filter((row) => row.set.sessionId === session.id);
    const completed = rows.filter((row) => row.set.isCompleted);

    const byExercise = new Map<number, { name: string; trackingType: TrackingType; sets: Array<{ weightKg: number; reps: number; durationSec: number }> }>();
    for (const row of completed) {
      const current = byExercise.get(row.exercise.id) ?? { name: row.exercise.name, trackingType: row.exercise.trackingType, sets: [] };
      current.sets.push({ weightKg: row.set.weightKg, reps: row.set.reps, durationSec: row.set.durationSec });
      byExercise.set(row.exercise.id, current);
    }

    const exerciseSummaries: HistoryExerciseSummary[] = [...byExercise.entries()].map(([exerciseId, value]) => ({
      exerciseId,
      name: value.name,
      trackingType: value.trackingType,
      completedSets: value.sets.length,
      totalReps: value.sets.reduce((sum, set) => sum + set.reps, 0),
      maxWeightKg: value.sets.reduce((max, set) => Math.max(max, set.weightKg), 0),
      bestSetLabel: bestSetLabel(value.trackingType, value.sets),
    }));

    return {
      ...session,
      completedSets: completed.length,
      totalSets: rows.length,
      exercises: exerciseSummaries,
    };
  });

  const body: HistoryResponse = { sessions: items, total, hasMore: offset + items.length < total, limit, offset };
  return c.json(body, 200);
});

/** GET /api/stats/history/:sessionId — full set-by-set breakdown. */
statsRoute.get("/history/:sessionId", (c) => {
  const sessionId = Number(c.req.param("sessionId"));
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    return c.json({ error: "invalid_id", message: "Session id must be a positive integer" }, 400);
  }

  const session = db.select().from(workoutSessions).where(eq(workoutSessions.id, sessionId)).get();
  if (!session) return c.json({ error: "not_found", message: "Workout not found" }, 404);

  return c.json({ session: buildSessionDetail(session) }, 200);
});
