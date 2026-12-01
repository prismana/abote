import type { PreviousSet, TrackingType } from "@shared/types";

/** `MM:SS` under an hour, `HH:MM:SS` above. */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function previousLabel(previous: PreviousSet | undefined, tracking: TrackingType): string {
  if (!previous) return "—";
  if (tracking === "duration_sec") return `${previous.durationSec}s`;
  if (tracking === "weight_reps" && previous.weightKg > 0) {
    return `${trimNumber(previous.weightKg)}×${previous.reps}`;
  }
  return `${previous.reps}`;
}

export function trimNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
}

export function formatKg(value: number): string {
  return value >= 1000 ? `${Math.round(value / 100) / 10}t` : `${Math.round(value)}kg`;
}
