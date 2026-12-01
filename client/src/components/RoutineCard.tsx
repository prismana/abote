import { useEffect, useRef, useState } from "react";
import { Copy, Loader2, MoreVertical, Pencil, Play, Trash2 } from "lucide-react";
import type { RoutineSummary } from "@shared/types";
import { categoryLabel, difficultyLabel, EQUIPMENT_LABELS } from "../lib/labels";

interface RoutineCardProps {
  routine: RoutineSummary;
  busy: boolean;
  onStart: (routine: RoutineSummary) => void;
  onEdit: (routine: RoutineSummary) => void;
  onDuplicate: (routine: RoutineSummary) => void;
  onDelete: (routine: RoutineSummary) => void;
}

export default function RoutineCard({ routine, busy, onStart, onEdit, onDuplicate, onDelete }: RoutineCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  const hiddenCount = Math.max(0, routine.exerciseCount - routine.preview.length);

  return (
    <article className="rounded-2xl border border-border-subtle bg-surface-raised p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 truncate text-sm font-semibold">{routine.name}</h3>
            <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
              {categoryLabel(routine.category)}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-text-muted">
            {routine.exerciseCount} exercises · {routine.estimatedSets} sets
            {routine.isPreset ? " · Preset" : ""}
          </p>
        </div>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            aria-label={`Actions for ${routine.name}`}
            aria-expanded={menuOpen}
            onClick={() => {
              setMenuOpen((open) => !open);
              setConfirmDelete(false);
            }}
            className="touch-target flex size-11 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary"
          >
            <MoreVertical size={18} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-12 z-20 w-44 overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-2xl">
              {confirmDelete ? (
                <div className="p-2">
                  <p className="px-1 pb-2 text-[11px] text-text-muted">Delete this routine?</p>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className="min-h-11 flex-1 rounded-lg bg-red-500/15 text-xs font-semibold text-red-400"
                      onClick={() => {
                        onDelete(routine);
                        setMenuOpen(false);
                        setConfirmDelete(false);
                      }}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      className="min-h-11 flex-1 rounded-lg bg-surface-muted text-xs font-semibold text-text-muted"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="py-1 text-xs">
                  <li>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center gap-2 px-3 text-left transition-colors hover:bg-surface-muted"
                      onClick={() => {
                        setMenuOpen(false);
                        onEdit(routine);
                      }}
                    >
                      <Pencil size={15} /> Edit
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center gap-2 px-3 text-left transition-colors hover:bg-surface-muted"
                      onClick={() => {
                        setMenuOpen(false);
                        onDuplicate(routine);
                      }}
                    >
                      <Copy size={15} /> Duplicate
                    </button>
                  </li>
                  {!routine.isPreset && (
                    <li>
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-red-400 transition-colors hover:bg-red-500/10"
                        onClick={() => setConfirmDelete(true)}
                      >
                        <Trash2 size={15} /> Delete
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <ul className="mt-3 space-y-1.5">
        {routine.preview.map((entry) => (
          <li key={entry.exerciseId} className="flex min-w-0 items-center gap-2 text-[11px]">
            <span className="size-1.5 shrink-0 rounded-full bg-accent/70" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-text-primary/90">{entry.name}</span>
            <span className="shrink-0 text-text-muted">{difficultyLabel(entry.difficultyRank)}</span>
            <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 font-semibold text-[9px] text-text-muted">
              {EQUIPMENT_LABELS[entry.equipment]}
            </span>
          </li>
        ))}
        {hiddenCount > 0 && (
          <li className="pl-3.5 text-[11px] text-text-muted">
            +{hiddenCount} more
          </li>
        )}
      </ul>

      <button
        type="button"
        onClick={() => onStart(routine)}
        disabled={busy}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-surface transition active:scale-[0.99] disabled:opacity-60"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
        {busy ? "Starting…" : "Start Routine"}
      </button>
    </article>
  );
}
