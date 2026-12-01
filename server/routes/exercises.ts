import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, like, or } from "drizzle-orm";
import { db } from "../db";
import { exercises } from "../db/schema";
import type { Exercise } from "../../shared/types";

const QuerySchema = z.object({
  category: z.enum(["legs", "abs", "upper_body", "back"]).optional(),
  equipment: z.enum(["dumbbell", "bodyweight"]).optional(),
  search: z.string().trim().max(80).optional(),
});

export const exercisesRoute = new Hono();

/** GET /api/exercises?category=&equipment=&search= — always Easy -> Hard. */
exercisesRoute.get("/", (c) => {
  const parsed = QuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: "invalid_query", message: "Invalid filter", details: parsed.error.flatten() }, 400);
  }

  const { category, equipment, search } = parsed.data;
  const conditions = [];

  if (category) conditions.push(eq(exercises.category, category));
  if (equipment) conditions.push(eq(exercises.equipment, equipment));
  if (search) {
    const term = `%${search.toLowerCase()}%`;
    conditions.push(or(like(exercises.slug, term), like(exercises.name, term)));
  }

  const rows = db
    .select()
    .from(exercises)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(exercises.category), asc(exercises.sortOrder))
    .all();

  const body: { exercises: Exercise[] } = { exercises: rows };
  return c.json(body, 200);
});
