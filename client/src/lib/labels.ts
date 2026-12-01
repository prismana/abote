import type { ExerciseCategory, MuscleGroup, RoutineCategory, Equipment } from "@shared/types";

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  legs: "Legs",
  abs: "Abs",
  upper_body: "Upper Body",
  back: "Back",
};

export function categoryLabel(category: RoutineCategory | null): string {
  if (!category) return "Custom";
  if (category === "custom") return "Custom";
  return CATEGORY_LABELS[category];
}

export const DIFFICULTY_LABELS: Record<number, string> = {
  1: "Easy",
  2: "Med",
  3: "Hard",
};

export function difficultyLabel(rank: number): string {
  return DIFFICULTY_LABELS[rank] ?? "Med";
}

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  dumbbell: "DB",
  bodyweight: "BW",
};

export function muscleLabel(muscle: MuscleGroup): string {
  return muscle.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatRest(seconds: number): string {
  return seconds >= 60 && seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds}s`;
}
