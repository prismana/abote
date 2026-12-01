import { useEffect, useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import type { Exercise, ExerciseCategory, Equipment } from "@shared/types";
import { CATEGORY_LABELS, difficultyLabel, EQUIPMENT_LABELS, muscleLabel } from "../lib/labels";
import Sheet from "./Sheet";

const CATEGORY_TABS: Array<{ key: "all" | ExerciseCategory; label: string }> = [
  { key: "all", label: "All" },
  { key: "legs", label: "Legs" },
  { key: "abs", label: "Abs" },
  { key: "upper_body", label: "Upper Body" },
  { key: "back", label: "Back" },
];

const EQUIPMENT_CHIPS: Array<{ key: "all" | Equipment; label: string }> = [
  { key: "all", label: "All" },
  { key: "dumbbell", label: "Dumbbell" },
  { key: "bodyweight", label: "Bodyweight" },
];

interface ExercisePickerModalProps {
  open: boolean;
  exercises: Exercise[];
  initialSelectedIds: number[];
  onClose: () => void;
  onConfirm: (selected: Exercise[]) => void;
}

export default function ExercisePickerModal({ open, exercises, initialSelectedIds, onClose, onConfirm }: ExercisePickerModalProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | ExerciseCategory>("all");
  const [equipment, setEquipment] = useState<"all" | Equipment>("all");
  const [selected, setSelected] = useState<number[]>(initialSelectedIds);

  // Re-sync whenever the sheet is reopened for a different routine.
  useEffect(() => {
    if (open) {
      setSelected(initialSelectedIds);
      setQuery("");
      setCategory("all");
      setEquipment("all");
    }
  }, [open, initialSelectedIds]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return exercises.filter((exercise) => {
      if (category !== "all" && exercise.category !== category) return false;
      if (equipment !== "all" && exercise.equipment !== equipment) return false;
      if (term && !exercise.name.toLowerCase().includes(term) && !exercise.muscleGroup.includes(term)) return false;
      return true;
    });
  }, [exercises, category, equipment, query]);

  const toggle = (id: number) => {
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
  };

  const confirm = () => {
    const picked = exercises.filter((exercise) => selected.includes(exercise.id));
    onConfirm(picked);
  };

  return (
    <Sheet
      open={open}
      title="Add exercises"
      subtitle={`${selected.length} selected`}
      onClose={onClose}
      bodyClassName="pt-3"
      footer={
        <button
          type="button"
          onClick={confirm}
          className="min-h-12 w-full rounded-xl bg-accent text-sm font-semibold text-surface transition active:scale-[0.99] disabled:opacity-50"
          disabled={selected.length === 0}
        >
          Add Selected ({selected.length})
        </button>
      }
    >
      <label className="relative block">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search exercises…"
          className="min-h-11 w-full rounded-xl border border-border-subtle bg-surface pl-9 pr-3 text-sm placeholder:text-text-muted/70 focus:border-accent focus:outline-none"
        />
      </label>

      <div className="mt-3 -mx-4 overflow-x-auto px-4">
        <div className="flex w-max gap-1.5">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategory(tab.key)}
              className={`min-h-11 shrink-0 rounded-lg px-3 text-xs font-medium transition-colors ${
                category === tab.key ? "bg-accent text-surface" : "bg-surface-muted text-text-muted"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {EQUIPMENT_CHIPS.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setEquipment(chip.key)}
            className={`min-h-11 rounded-full px-3 text-[11px] font-medium transition-colors ${
              equipment === chip.key ? "bg-accent/20 text-accent ring-1 ring-accent/40" : "bg-surface-muted text-text-muted"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <ul className="mt-3 divide-y divide-border-subtle">
        {filtered.map((exercise) => {
          const isSelected = selected.includes(exercise.id);
          return (
            <li key={exercise.id}>
              <button
                type="button"
                onClick={() => toggle(exercise.id)}
                aria-pressed={isSelected}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
              >
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-md border ${
                    isSelected ? "border-accent bg-accent text-surface" : "border-border-subtle bg-surface"
                  }`}
                  aria-hidden="true"
                >
                  {isSelected && <Check size={14} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{exercise.name}</span>
                  <span className="block truncate text-[11px] capitalize text-text-muted">{muscleLabel(exercise.muscleGroup)}</span>
                </span>
                <span className="shrink-0 text-[10px] text-text-muted">{difficultyLabel(exercise.difficultyRank)}</span>
                <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 text-[9px] font-semibold text-text-muted">
                  {EQUIPMENT_LABELS[exercise.equipment]}
                </span>
              </button>
            </li>
          );
        })}
        {filtered.length === 0 && <li className="py-6 text-center text-xs text-text-muted">No exercises match those filters.</li>}
      </ul>

      <p className="mt-2 text-[10px] text-text-muted">
        {CATEGORY_LABELS.legs} / {CATEGORY_LABELS.abs} / {CATEGORY_LABELS.upper_body} / {CATEGORY_LABELS.back} · ordered Easy → Hard
      </p>
    </Sheet>
  );
}
