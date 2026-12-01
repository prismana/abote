import { Pause, Play, SkipForward } from "lucide-react";
import { formatClock } from "../lib/format";

interface RestTimerBarProps {
  mode: "set" | "exercise";
  remainingMs: number;
  totalMs: number;
  paused: boolean;
  onAdjust: (deltaSec: number) => void;
  onTogglePause: () => void;
  onSkip: () => void;
}

export default function RestTimerBar({ mode, remainingMs, totalMs, paused, onAdjust, onTogglePause, onSkip }: RestTimerBarProps) {
  const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const progress = totalMs > 0 ? Math.min(1, Math.max(0, 1 - remainingMs / totalMs)) : 1;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface-raised/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
      <div className="mx-auto w-full max-w-md px-4 pt-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-accent">
              {mode === "set" ? "Set Rest" : "Next Exercise Rest"}
              {paused && <span className="ml-2 text-text-muted">paused</span>}
            </p>
            <p className="text-3xl font-semibold tabular-nums leading-tight" aria-live="polite">
              {formatClock(remainingSec)}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAdjust(-15)}
              className="min-h-11 min-w-11 rounded-xl bg-surface-muted px-2 text-xs font-semibold text-text-primary"
              aria-label="Subtract 15 seconds"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-surface-muted text-text-primary"
              aria-label={paused ? "Resume rest timer" : "Pause rest timer"}
            >
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <button
              type="button"
              onClick={() => onAdjust(15)}
              className="min-h-11 min-w-11 rounded-xl bg-surface-muted px-2 text-xs font-semibold text-text-primary"
              aria-label="Add 15 seconds"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-accent/15 text-accent"
              aria-label="Skip rest"
            >
              <SkipForward size={18} />
            </button>
          </div>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div className="h-full rounded-full bg-accent transition-[width] duration-200 ease-linear" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </div>
  );
}
