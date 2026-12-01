import { z } from "zod";

/**
 * Typed environment loader.
 * Bun automatically loads `.env` / `.env.local` from the project root.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  DATABASE_PATH: z.string().min(1).default("./data/workout.db"),
  /** Empty string = single-user mode (no login wall). */
  APP_PIN: z.string().trim().default(""),
  AUTH_SECRET: z.string().trim().default(""),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration -> ${issues}`);
}

export const env = Object.freeze(parsed.data);

export const isProduction = env.NODE_ENV === "production";

/** Root directory that holds the compiled SPA (relative to cwd). */
export const CLIENT_DIST = "./dist/client";
