import { Hono } from "hono";
import { logger } from "hono/logger";
import { serveStatic } from "hono/bun";
import { existsSync } from "node:fs";
import { env, isProduction, CLIENT_DIST } from "./env";
import { initDatabase } from "./db/init";
import { authGuard } from "./middleware/auth";
import { healthRoute } from "./routes/health";
import { exercisesRoute } from "./routes/exercises";
import { routinesRoute } from "./routes/routines";
import { sessionsRoute } from "./routes/sessions";
import { statsRoute } from "./routes/stats";
import { exportRoute } from "./routes/export";

// Create data/, apply migrations, seed the exercise library when empty.
initDatabase();

const app = new Hono();

if (!isProduction) {
  app.use("*", logger());
}

// Auth gate for the API. Pass-through in single-user mode.
app.use("/api/*", authGuard);

// --- API routes -----------------------------------------------------------
app.route("/api/health", healthRoute);
app.route("/api/exercises", exercisesRoute);
app.route("/api/routines", routinesRoute);
app.route("/api/sessions", sessionsRoute);
app.route("/api/stats", statsRoute);
app.route("/api/export", exportRoute);

// Unknown API routes must never fall through to the SPA.
app.all("/api/*", (c) => c.json({ error: "not_found", message: `No API route for ${c.req.path}` }, 404));

// --- Static SPA (production parity: one port serves API + client) ----------
const hasClientBuild = existsSync(CLIENT_DIST);

if (hasClientBuild) {
  app.use("/assets/*", serveStatic({ root: CLIENT_DIST }));

  // Manifest + service worker need exact content types and no-cache on the SW.
  app.get("/manifest.webmanifest", async (c) => {
    const file = Bun.file(`${CLIENT_DIST}/manifest.webmanifest`);
    if (!(await file.exists())) return c.notFound();
    return c.body(await file.arrayBuffer(), 200, {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=3600",
    });
  });

  app.get("/sw.js", async (c) => {
    const file = Bun.file(`${CLIENT_DIST}/sw.js`);
    if (!(await file.exists())) return c.notFound();
    return c.body(await file.arrayBuffer(), 200, {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-cache",
      "Service-Worker-Allowed": "/",
    });
  });

  // Real files (icons, favicon) first; unknown paths fall through to the SPA.
  app.use("/*", serveStatic({ root: CLIENT_DIST }));
  app.get("*", serveStatic({ path: `${CLIENT_DIST}/index.html` }));
} else {
  console.log(`[server] ${CLIENT_DIST} not found — run \`bun run build\` for the SPA. API stays available.`);
}

app.notFound((c) => c.text("Not Found", 404));

app.onError((err, c) => {
  console.error("[server] unhandled error", err);
  return c.json({ error: "internal_error", message: "Something went wrong" }, 500);
});

export default {
  port: env.PORT,
  fetch: app.fetch,
  idleTimeout: 120,
};
