import type { ReactNode } from "react";
import { ChevronRight, Clock, Dumbbell, Flame, Loader2, TrendingUp } from "lucide-react";
import type { HistoryItem } from "@shared/types";
import { formatClock } from "../lib/format";
import { formatDateTime, formatNumber } from "../lib/date";

interface WorkoutHistoryListProps {
  sessions: HistoryItem[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  dateFilter: string | null;
  onOpen: (item: HistoryItem) => void;
  onLoadMore: () => void;
  onClearDate: () => void;
  emptyState: ReactNode;
}

export default function WorkoutHistoryList({
  sessions,
  loading,
  loadingMore,
  hasMore,
  dateFilter,
  onOpen,
  onLoadMore,
  onClearDate,
  emptyState,
}: WorkoutHistoryListProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-text-muted">
        <Loader2 size={16} className="animate-spin" /> Loading history…
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border-subtle p-6 text-center">
        <p className="text-sm text-text-muted">{dateFilter ? "No workout logged on this date." : "No workouts logged yet."}</p>
        {dateFilter && (
          <button type="button" onClick={onClearDate} className="mt-2 min-h-11 rounded-lg bg-surface-muted px-3 text-xs font-semibold text-accent">
            Clear date filter
          </button>
        )}
        {!dateFilter && <div className="mt-3">{emptyState}</div>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {sessions.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onOpen(item)}
              className="flex w-full items-center gap-3 rounded-2xl border border-border-subtle bg-surface-raised p-3 text-left transition-colors active:bg-surface-muted"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <Dumbbell size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{item.routineName}</span>
                <span className="block truncate text-[11px] text-text-muted">{formatDateTime(item.finishedAt ?? item.startedAt)}</span>
                <span className="mt-1.5 flex flex-wrap gap-1">
                  <span className="flex items-center gap-0.5 rounded bg-surface-muted px-1.5 py-0.5 text-[9px] text-text-muted">
                    <Clock size={9} /> {formatClock(item.durationSec)}
                  </span>
                  <span className="flex items-center gap-0.5 rounded bg-surface-muted px-1.5 py-0.5 text-[9px] text-text-muted">
                    <TrendingUp size={9} /> {formatNumber(item.totalVolumeKg)} kg
                  </span>
                  <span className="flex items-center gap-0.5 rounded bg-surface-muted px-1.5 py-0.5 text-[9px] text-text-muted">
                    <Flame size={9} /> {formatNumber(item.totalReps)} reps
                  </span>
                  <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[9px] text-text-muted">
                    {item.completedSets}/{item.totalSets} sets
                  </span>
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-text-muted" />
            </button>
          </li>
        ))}
      </ul>

      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loadingMore}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-muted text-xs font-semibold text-text-muted disabled:opacity-60"
        >
          {loadingMore && <Loader2 size={14} className="animate-spin" />}
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
