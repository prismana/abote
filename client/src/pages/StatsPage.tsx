import { BarChart3 } from "lucide-react";

export default function StatsPage() {
  return (
    <section className="px-4 pt-safe">
      <header className="flex items-center gap-3 py-4">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
          <BarChart3 size={24} />
        </span>
        <div>
          <h1 className="text-lg font-semibold leading-tight">Stats</h1>
          <p className="text-xs text-text-muted">Volume, streaks and history</p>
        </div>
      </header>

      <div className="rounded-2xl border border-border-subtle bg-surface-raised p-4">
        <p className="text-sm text-text-muted">Charts, calendar and history arrive in Step 5.</p>
      </div>
    </section>
  );
}
