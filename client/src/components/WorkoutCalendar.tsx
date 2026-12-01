import { ChevronLeft, ChevronRight, Dot } from "lucide-react";
import type { CalendarDayEntry } from "@shared/types";
import { buildMonthGrid, formatNumber, monthLabel, todayISO } from "../lib/date";

interface WorkoutCalendarProps {
  year: number;
  month: number;
  days: CalendarDayEntry[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
  onChangeMonth: (delta: number) => void;
  onToday: () => void;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"] as const;

export default function WorkoutCalendar({ year, month, days, selectedDate, onSelectDate, onChangeMonth, onToday }: WorkoutCalendarProps) {
  const cells = buildMonthGrid(year, month);
  const byDate = new Map(days.map((entry) => [entry.date, entry] as const));
  const today = todayISO();

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface-raised p-3">
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{monthLabel(year, month)}</h2>
        <button
          type="button"
          onClick={onToday}
          className="min-h-11 rounded-lg bg-surface-muted px-3 text-[11px] font-semibold text-text-muted"
        >
          Today
        </button>
        <button
          type="button"
          onClick={() => onChangeMonth(-1)}
          className="flex size-11 items-center justify-center rounded-lg bg-surface-muted text-text-muted"
          aria-label="Previous month"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          onClick={() => onChangeMonth(1)}
          className="flex size-11 items-center justify-center rounded-lg bg-surface-muted text-text-muted"
          aria-label="Next month"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wide text-text-muted">
        {WEEKDAYS.map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell, index) => {
          if (!cell.date) return <span key={`pad-${index}`} className="aspect-square" />;

          const entry = byDate.get(cell.date);
          const isToday = cell.date === today;
          const isSelected = cell.date === selectedDate;

          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : (cell.date ?? null))}
              aria-pressed={isSelected}
              aria-label={`${cell.date}${entry ? ` — ${entry.sessionIds.length} workout${entry.sessionIds.length > 1 ? "s" : ""}` : ""}`}
              className={`relative flex aspect-square min-h-11 flex-col items-center justify-center rounded-lg text-[12px] tabular-nums transition-colors ${
                isSelected
                  ? "bg-accent text-surface"
                  : entry
                    ? entry.sessionIds.length > 1
                      ? "bg-accent/25 text-text-primary ring-1 ring-accent/60"
                      : "bg-accent/15 text-text-primary"
                    : "bg-surface text-text-muted"
              } ${isToday && !isSelected ? "ring-1 ring-border-subtle" : ""}`}
            >
              {cell.day}
              {entry && (
                <span
                  className={`absolute bottom-1 size-1 rounded-full ${isSelected ? "bg-surface" : "bg-accent"}`}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {selectedDate && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-surface p-2">
          <p className="min-w-0 flex-1 truncate text-[11px] text-text-muted">
            {byDate.get(selectedDate)
              ? `${byDate.get(selectedDate)?.routineNames.join(", ")} · ${formatNumber(byDate.get(selectedDate)?.totalVolumeKg ?? 0)} kg`
              : "No workout logged on this date"}
          </p>
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className="min-h-11 shrink-0 rounded-lg bg-surface-muted px-3 text-[11px] font-semibold text-accent"
          >
            Clear date filter
          </button>
        </div>
      )}

      <p className="mt-2 flex items-center justify-center gap-1 text-[10px] text-text-muted">
        <Dot size={12} className="text-accent" /> highlighted days have a logged workout
      </p>
    </section>
  );
}
