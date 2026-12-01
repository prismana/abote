import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2, Plus, X } from "lucide-react";
import type { CreateRoutineInput, Equipment, Exercise, RoutineDetail, TrackingType } from "@shared/types";
import { difficultyLabel, EQUIPMENT_LABELS } from "../lib/labels";
import { createRoutine, updateRoutine } from "../lib/api";
import Sheet from "./Sheet";
import ExercisePickerModal from "./ExercisePickerModal";

interface DraftEntry {
  exerciseId: number;
  name: string;
  equipment: Equipment;
  trackingType: TrackingType;
  difficultyRank: number;
  targetSets: number;
  targetReps: number | null;
  targetDurationSec: number | null;
  restSec: number;
}

interface RoutineEditorModalProps {
  open: boolean;
  initial: RoutineDetail | null;
  exercises: Exercise[];
  onClose: () => void;
  onSaved: (routine: RoutineDetail) => void;
}

function NumField({
  label,
  value,
  onChange,
  min = 0,
  max = 999,
}: {
  label: string;
  value: number | null;
  onChange: (next: number | null) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block truncate text-[10px] uppercase tracking-wide text-text-muted">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value ?? ""}
        onChange={(event) => {
          const raw = event.target.value;
          onChange(raw === "" ? null : Number(raw));
        }}
        onFocus={(event) => event.currentTarget.select()}
        className="min-h-11 w-full rounded-lg border border-border-subtle bg-surface px-2 text-center text-sm tabular-nums focus:border-accent focus:outline-none"
      />
    </label>
  );
}

export default function RoutineEditorModal({ open, initial, exercises, onClose, onSaved }: RoutineEditorModalProps) {
  const [name, setName] = useState("");
  const [restSec, setRestSec] = useState(90);
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setError(null);
    setPickerOpen(false);

    if (initial) {
      setName(initial.name);
      setRestSec(initial.defaultExerciseRestSec);
      setEntries(
        initial.exercises.map((entry) => ({
          exerciseId: entry.exerciseId,
          name: entry.exercise.name,
          equipment: entry.exercise.equipment,
          trackingType: entry.exercise.trackingType,
          difficultyRank: entry.exercise.difficultyRank,
          targetSets: entry.targetSets,
          targetReps: entry.targetReps,
          targetDurationSec: entry.targetDurationSec,
          restSec: entry.restSec,
        })),
      );
      return;
    }

    setName("");
    setRestSec(90);
    setEntries([]);
  }, [open, initial]);

  const selectedIds = useMemo(() => entries.map((entry) => entry.exerciseId), [entries]);

  const patchEntry = (index: number, patch: Partial<DraftEntry>) => {
    setEntries((current) => current.map((entry, position) => (position === index ? { ...entry, ...patch } : entry)));
  };

  const move = (index: number, direction: -1 | 1) => {
    setEntries((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (!moved) return current;
      next.splice(target, 0, moved);
      return next;
    });
  };

  const remove = (index: number) => {
    setEntries((current) => current.filter((_, position) => position !== index));
  };

  const addExercises = (picked: Exercise[]) => {
    setEntries((current) => {
      const existing = new Set(current.map((entry) => entry.exerciseId));
      const additions = picked
        .filter((exercise) => !existing.has(exercise.id))
        .map<DraftEntry>((exercise) => ({
          exerciseId: exercise.id,
          name: exercise.name,
          equipment: exercise.equipment,
          trackingType: exercise.trackingType,
          difficultyRank: exercise.difficultyRank,
          targetSets: 3,
          targetReps: exercise.trackingType === "duration_sec" ? null : 10,
          targetDurationSec: exercise.trackingType === "duration_sec" ? (exercise.slug === "plank" ? 45 : 30) : null,
          restSec: exercise.defaultRestSec,
        }));
      return [...current, ...additions];
    });
    setPickerOpen(false);
  };

  const sortEasyToHard = () => {
    setEntries((current) => [...current].sort((a, b) => a.difficultyRank - b.difficultyRank || a.name.localeCompare(b.name)));
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give the routine a name.");
      return;
    }
    if (entries.length === 0) {
      setError("Add at least one exercise.");
      return;
    }

    const payload: CreateRoutineInput = {
      name: trimmed,
      description: initial?.description ?? null,
      defaultExerciseRestSec: Math.min(900, Math.max(0, restSec || 0)),
      exercises: entries.map((entry) => ({
        exerciseId: entry.exerciseId,
        targetSets: Math.min(20, Math.max(1, entry.targetSets || 3)),
        targetReps: entry.trackingType === "duration_sec" ? null : Math.min(500, Math.max(1, entry.targetReps ?? 10)),
        targetDurationSec: entry.trackingType === "duration_sec" ? Math.min(3600, Math.max(1, entry.targetDurationSec ?? 30)) : null,
        restSec: Math.min(900, Math.max(0, entry.restSec || 0)),
      })),
    };

    setSaving(true);
    setError(null);
    try {
      const result = initial ? await updateRoutine(initial.id, payload) : await createRoutine(payload);
      onSaved(result.routine);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save routine");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        title={initial ? "Edit routine" : "New routine"}
        subtitle={`${entries.length} exercise${entries.length === 1 ? "" : "s"}`}
        onClose={onClose}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-12 flex-1 rounded-xl bg-surface-muted text-sm font-semibold text-text-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="flex min-h-12 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-surface disabled:opacity-60"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? "Saving…" : "Save routine"}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-wide text-text-muted">Routine name</span>
            <input
              type="text"
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Push Day A"
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm placeholder:text-text-muted/60 focus:border-accent focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-wide text-text-muted">Rest between exercises (sec)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={900}
              value={restSec}
              onChange={(event) => setRestSec(Number(event.target.value))}
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm tabular-nums focus:border-accent focus:outline-none"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent/15 text-xs font-semibold text-accent"
            >
              <Plus size={16} /> Add exercises
            </button>
            <button
              type="button"
              onClick={sortEasyToHard}
              disabled={entries.length < 2}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-surface-muted px-3 text-xs font-semibold text-text-muted disabled:opacity-40"
            >
              <ArrowUpDown size={15} /> Easy → Hard
            </button>
          </div>

          <ul className="space-y-2">
            {entries.map((entry, index) => (
              <li key={`${entry.exerciseId}-${index}`} className="rounded-xl border border-border-subtle bg-surface p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 w-4 shrink-0 text-[11px] tabular-nums text-text-muted">{index + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{entry.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-text-muted">
                      <span>{difficultyLabel(entry.difficultyRank)}</span>
                      <span className="rounded bg-surface-muted px-1.5 py-0.5 font-semibold">{EQUIPMENT_LABELS[entry.equipment]}</span>
                      {entry.trackingType === "duration_sec" && <span className="text-accent">timed</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={`Move ${entry.name} up`}
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      className="flex size-11 items-center justify-center rounded-lg text-text-muted disabled:opacity-25"
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${entry.name} down`}
                      onClick={() => move(index, 1)}
                      disabled={index === entries.length - 1}
                      className="flex size-11 items-center justify-center rounded-lg text-text-muted disabled:opacity-25"
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${entry.name}`}
                      onClick={() => remove(index)}
                      className="flex size-11 items-center justify-center rounded-lg text-red-400"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-2">
                  <NumField label="Sets" value={entry.targetSets} min={1} max={20} onChange={(next) => patchEntry(index, { targetSets: next ?? 3 })} />
                  {entry.trackingType === "duration_sec" ? (
                    <NumField
                      label="Sec"
                      value={entry.targetDurationSec}
                      min={1}
                      max={3600}
                      onChange={(next) => patchEntry(index, { targetDurationSec: next })}
                    />
                  ) : (
                    <NumField
                      label="Reps"
                      value={entry.targetReps}
                      min={1}
                      max={500}
                      onChange={(next) => patchEntry(index, { targetReps: next })}
                    />
                  )}
                  <NumField label="Rest (s)" value={entry.restSec} min={0} max={900} onChange={(next) => patchEntry(index, { restSec: next ?? 0 })} />
                </div>
              </li>
            ))}
          </ul>

          {entries.length === 0 && (
            <p className="rounded-xl border border-dashed border-border-subtle p-4 text-center text-xs text-text-muted">
              No exercises yet — tap <span className="text-accent">Add exercises</span> to pick from the 54-move library.
            </p>
          )}

          {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>}
        </div>
      </Sheet>

      <ExercisePickerModal
        open={open && pickerOpen}
        exercises={exercises}
        initialSelectedIds={selectedIds}
        onClose={() => setPickerOpen(false)}
        onConfirm={addExercises}
      />
    </>
  );
}
