import { sql } from "drizzle-orm";
import { db } from "./index";
import { runMigrations } from "./migrate";
import { seed } from "./seed";
import { exercises } from "./schema";

/**
 * Boot-time database preparation:
 * 1. `data/` is created on connection open (see ./index.ts).
 * 2. Pending migrations are applied.
 * 3. The 54-exercise library + 4 preset routines are seeded when empty.
 *
 * Safe to call on every start: both steps are idempotent.
 */
export function initDatabase(): void {
  runMigrations();

  const row = db.select({ count: sql<number>`count(*)` }).from(exercises).get();
  const count = row?.count ?? 0;

  if (count === 0) {
    const result = seed(db);
    console.log(`[db] seeded ${result.exercises} exercises and ${result.routines} routines`);
    return;
  }

  console.log(`[db] ready (${count} exercises)`);
}
