import { useParams } from "react-router-dom";
import { Timer } from "lucide-react";

export default function ExerciseModePage() {
  const { sessionId } = useParams<{ sessionId: string }>();

  return (
    <section className="flex min-h-dvh flex-col px-4 pt-safe">
      <header className="flex items-center gap-3 py-4">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <Timer size={24} />
        </span>
        <div>
          <h1 className="text-lg font-semibold leading-tight">Exercise Mode</h1>
          <p className="text-xs text-text-muted">Session #{sessionId}</p>
        </div>
      </header>

      <div className="rounded-2xl border border-border-subtle bg-surface-raised p-4">
        <p className="text-sm text-text-muted">Set logging, timers and audio cues arrive in Step 4.</p>
      </div>
    </section>
  );
}
