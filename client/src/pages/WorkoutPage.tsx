import { useEffect, useState } from "react";
import { Dumbbell } from "lucide-react";
import { getHealth } from "../lib/api";
import type { HealthResponse } from "@shared/types";

export default function WorkoutPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((data) => {
        if (!cancelled) setHealth(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "API unreachable");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="px-4 pt-safe">
      <header className="flex items-center gap-3 py-4">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <Dumbbell size={24} />
        </span>
        <div>
          <h1 className="text-lg font-semibold leading-tight">Today&apos;s Workout</h1>
          <p className="text-xs text-text-muted">Pick a routine and start training</p>
        </div>
      </header>

      <div className="rounded-2xl border border-border-subtle bg-surface-raised p-4">
        <p className="text-sm text-text-muted">
          Routine builder and quick-start land here in Step 3.
        </p>
      </div>

      <div className="mt-3 rounded-2xl border border-border-subtle bg-surface-muted p-4 text-xs text-text-muted">
        <p className="font-medium text-text-primary">API status</p>
        <p className="mt-1">
          {error
            ? `error: ${error}`
            : health
              ? `${health.status} · ${health.authMode} · ${new Date(health.timestamp).toLocaleTimeString()}`
              : "checking…"}
        </p>
      </div>
    </section>
  );
}
