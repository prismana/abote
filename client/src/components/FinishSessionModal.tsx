import { Loader2 } from "lucide-react";
import { formatClock, formatKg } from "../lib/format";
import Sheet from "./Sheet";

export interface FinishSummary {
  durationSec: number;
  completedSets: number;
  totalSets: number;
  volumeKg: number;
  reps: number;
}

interface FinishSessionModalProps {
  open: boolean;
  summary: FinishSummary;
  notes: string;
  saving: boolean;
  onChangeNotes: (notes: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function FinishSessionModal({
  open,
  summary,
  notes,
  saving,
  onChangeNotes,
  onCancel,
  onConfirm,
}: FinishSessionModalProps) {
  const stats: Array<{ label: string; value: string }> = [
    { label: "Duration", value: formatClock(summary.durationSec) },
    { label: "Sets", value: `${summary.completedSets}/${summary.totalSets}` },
    { label: "Volume", value: formatKg(summary.volumeKg) },
    { label: "Reps", value: String(summary.reps) },
  ];

  return (
    <Sheet
      open={open}
      title="Finish session?"
      subtitle="Review your workout before saving"
      onClose={onCancel}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="min-h-12 flex-1 rounded-xl bg-surface-muted text-sm font-semibold text-text-muted">
            Keep training
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-surface disabled:opacity-60"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? "Saving…" : "Finish session"}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border-subtle bg-surface p-3">
            <p className="text-[10px] uppercase tracking-wide text-text-muted">{stat.label}</p>
            <p className="text-lg font-semibold tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      <label className="mt-3 block">
        <span className="mb-1 block text-[10px] uppercase tracking-wide text-text-muted">Notes (optional)</span>
        <textarea
          value={notes}
          onChange={(event) => onChangeNotes(event.target.value)}
          rows={3}
          maxLength={500}
          placeholder="How did it feel?"
          className="w-full resize-none rounded-xl border border-border-subtle bg-surface p-3 text-sm placeholder:text-text-muted/60 focus:border-accent focus:outline-none"
        />
      </label>
    </Sheet>
  );
}
