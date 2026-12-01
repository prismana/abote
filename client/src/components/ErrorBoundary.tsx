import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Catches render crashes so the user gets a recovery screen instead of a blank page. */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[ui] render error", error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
          <AlertTriangle size={26} />
        </span>
        <div>
          <h1 className="text-base font-semibold">Something went wrong</h1>
          <p className="mt-1 text-xs text-text-muted">
            Your saved workouts are safe. Reload to keep training — if the screen keeps crashing, the details are below.
          </p>
        </div>
        <pre className="max-h-32 w-full overflow-auto rounded-xl bg-surface-raised p-3 text-left text-[10px] leading-relaxed text-text-muted">
          {error.message}
        </pre>
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={() => {
              window.location.assign("/");
            }}
            className="min-h-12 flex-1 rounded-xl bg-surface-muted text-sm font-semibold text-text-muted"
          >
            Back to workouts
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.reload();
            }}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-surface"
          >
            <RotateCw size={16} /> Reload
          </button>
        </div>
      </div>
    );
  }
}
