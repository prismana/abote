import { createMiddleware } from "hono/factory";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "../env";

/**
 * authGuard — single-user-first authentication hook.
 *
 * v1 behaviour (APP_PIN unset):
 *   Pass-through. The app is fully usable with zero friction.
 *
 * Future upscale (APP_PIN set):
 *   Requires a PIN on every `/api/*` request, supplied either as the
 *   `x-app-pin` header (API clients) or as the `app_pin` cookie (browser).
 *   Comparison uses a constant-time check so timing cannot leak the PIN.
 *   `/api/health` and `/api/auth/*` are always public so the client can
 *   probe the auth mode and reach the login endpoint before being gated.
 */
const PUBLIC_PATHS = new Set(["/api/health"]);

function isPublicPath(path: string): boolean {
  if (PUBLIC_PATHS.has(path)) return true;
  return path === "/api/auth" || path.startsWith("/api/auth/");
}

function safeEqual(a: string, b: string): boolean {
  // Hash both sides first: the comparison then runs over fixed-length
  // digests, so neither content nor length can leak through timing.
  const digest = (value: string): Buffer => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export const authGuard = createMiddleware(async (c, next) => {
  // Single-user mode: no PIN configured, no gate.
  if (!env.APP_PIN) {
    await next();
    return;
  }

  if (isPublicPath(c.req.path)) {
    await next();
    return;
  }

  const provided = c.req.header("x-app-pin") ?? readCookie(c.req.header("cookie"), "app_pin");

  if (!provided || !safeEqual(provided, env.APP_PIN)) {
    return c.json({ error: "unauthorized", message: "PIN required" }, 401);
  }

  await next();
});
