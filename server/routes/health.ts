import type { HealthResponse } from "../../shared/types";
import { env } from "../env";
import { Hono } from "hono";

export const healthRoute = new Hono();

healthRoute.get("/", (c) => {
  const body: HealthResponse = {
    status: "ok",
    authMode: env.APP_PIN ? "pin" : "single-user",
    timestamp: new Date().toISOString(),
  };
  return c.json(body, 200);
});
