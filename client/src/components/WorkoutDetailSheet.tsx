import { useState } from "react";
import { CalendarX2, Clock, Dumbbell, Flame, Loader2, Trash2, TrendingUp } from "lucide-react";
import type { HistoryItem, SessionDetail } from "@shared/types";
import { formatClock, previousLabel } from "../lib/format";
import { formatDateTime, formatNumber } from "../lib/date";
import ConfirmSheet from "./ConfirmSheet";
import Sheet from "./Sheet";

interface WorkoutDetailSheetProps {
  open: boolean;
  item: HistoryItem | null;
  session: SessionDetail | null;
  loading: boolean;
  deleting: boolean;
  onClose: () => void;
  onDelete: () => void;
}

function bestSetIndex(sets: SessionDetail["exercises"][number]["sets"]): number {
  if (sets.length === 0) return -1;
  let best = 0;
  for (let index = 1; index < sets.length; index += 1) {
    const current = sets[index];
    const champion = sets[best];
    if (!current || !champion) continue;
    if (current.weightKg * current.reps > champion.weightKg * champion.reps) best = index;
  }
  return best;
}

export default function WorkoutDetailSheet({ open, item, session, loading, deleting, onClose, onDelete }: WorkoutDetailSheetProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Sheet
        open={open}
        title={item?.routineName ?? "Workout"}
        subtitle={item ? formatDateTime(item.finishedAt ?? item.startedAt) : undefined}
        onClose={onClose}
      >
        {loading && (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-text-muted">
            <Loader2 size={16} className="animate-spin" /> Loading workout…
          </div>
        )}

        {!loading && session && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-surface p-2.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-text-muted">
                  <Clock size={11} /> Duration
                </p>
                <p className="text-base font-semibold tabular-nums">{formatClock(session.durationSec)}</p>
              </div>
              <div className="rounded-xl bg-surface p-2.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-text-muted">
                  <TrendingUp size={11} /> Volume
                </p>
                <p className="text-base font-semibold tabular-nums">{formatNumber(session.totalVolumeKg)} kg</p>
              </div>
              <div className="rounded-xl bg-surface p-2.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-text-muted">
                  <Flame size={11} /> Reps
                </p>
                <p className="text-base font-semibold tabular-nums">{formatNumber(session.totalReps)}</p>
              </div>
              <div className="rounded-xl bg-surface p-2.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-text-muted">
                  <Dumbbell size={11} /> Sets
                </p>
                <p className="text-base font-semibold tabular-nums">
                  {session.exercises.reduce((sum, entry) => sum + entry.sets.filter((set) => set.isCompleted).length, 0)}
                </p>
              </div>
            </div>

            {session.notes && <p className="rounded-xl bg-surface p-3 text-xs italic text-text-muted">“{session.notes}”</p>}

            <ul className="space-y-2">
              {session.exercises.map((entry) => {
                const completed = entry.sets.filter((set) => set.isCompleted);
                const bestIndex = bestSetIndex(completed);
                return (
                  <li key={entry.exerciseId} className="rounded-xl border border-border-subtle bg-surface p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="min-w-0 truncate text-[13px] font-medium">{entry.exercise.name}</p>
                      <span className="shrink-0 text-[10px] text-text-muted">{completed.length} sets</span>
                    </div>
                    <ul className="mt-1.5 space-y-1">
                      {entry.sets.map((set) => {
                        const completedIndex = completed.findIndex((row) => row.setNumber === set.setNumber);
                        const isBest = completedIndex !== -1 && completedIndex === bestIndex;
                        return (
                          <li
                            key={set.setNumber}
                            className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] tabular-nums ${
                              isBest ? "bg-accent/10 text-accent" : set.isCompleted ? "text-text-primary" : "text-text-muted/60"
                            }`}
                          >
                            <span>Set {set.setNumber}</span>
                            <span>
                              {entry.exercise.trackingType === "duration_sec"
                                ? `${set.durationSec}s`
                                : previousLabel(
                                    { setNumber: set.setNumber, weightKg: set.weightKg, reps: set.reps, durationSec: set.durationSec },
                                    entry.exercise.trackingType,
                                  )}
                            </span>
                            {isBest && <span className="text-[9px] font-semibold uppercase">best</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 text-sm font-semibold text-red-400"
            >
              <Trash2 size={16} /> Delete this log
            </button>
          </div>
        )}

        {!loading && !session && (
          <div className="flex flex-col items-center gap-2 py-8 text-text-muted">
            <CalendarX2 size={22} />
            <p className="text-xs">Could not load this workout.</p>
          </div>
        )}
      </Sheet>

      <ConfirmSheet
        open={confirming}
        title="Delete this workout log?"
        message="The session will be removed from your stats and history. This cannot be undone."
        confirmLabel="Delete log"
        destructive
        busy={deleting}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onDelete();
        }}
      />
    </>
  );
}
