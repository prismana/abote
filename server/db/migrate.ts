import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { resolve } from "node:path";
import { db, sqlite } from "./index";

const MIGRATIONS_FOLDER = resolve(import.meta.dir, "migrations");

/** Apply every pending migration in `server/db/migrations`. */
export function runMigrations(): void {
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}

if (import.meta.main) {
  runMigrations();
  console.log(`[migrate] up to date (${MIGRATIONS_FOLDER})`);
  sqlite.close();
}
