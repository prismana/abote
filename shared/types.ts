/**
 * Shared API contracts between the Hono server and the React client.
 * Keep this file dependency-free: no `any`, no runtime imports.
 */

export type AuthMode = "single-user" | "pin";

export interface HealthResponse {
  status: "ok";
  authMode: AuthMode;
  timestamp: string;
}

/** Standard error body returned by the API for non-2xx responses. */
export interface ApiErrorBody {
  error: string;
  message: string;
  details?: unknown;
}

export type MuscleGroup =
  | "chest"
  | "back"
  | "lats"
  | "traps"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "quadriceps"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "core"
  | "full_body";

export type Equipment = "dumbbell" | "bodyweight" | "barbell" | "machine" | "other";

/** An exercise definition (seeded catalog or user-created). */
export interface Exercise {
  id: number;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  isCustom: boolean;
  createdAt: number;
}

/** One *planned* entry inside a routine template. */
export interface RoutineExercise {
  id: number;
  routineId: number;
  exerciseId: number;
  position: number;
  targetSets: number;
  targetReps: number | null;
  targetWeight: number | null;
  targetDurationSec: number | null;
  restSec: number;
}

/** A reusable workout template. */
export interface Routine {
  id: number;
  name: string;
  notes: string | null;
  createdAt: number;
  exercises: RoutineExercise[];
}

export type SessionStatus = "active" | "completed" | "abandoned";

/** A logged workout session. */
export interface WorkoutSession {
  id: number;
  routineId: number | null;
  name: string;
  status: SessionStatus;
  startedAt: number;
  finishedAt: number | null;
  notes: string | null;
}

/** A single performed set inside a session. */
export interface WorkoutSet {
  id: number;
  sessionId: number;
  exerciseId: number;
  position: number;
  setNumber: number;
  weight: number | null;
  reps: number | null;
  durationSec: number | null;
  restSec: number | null;
  completed: boolean;
  completedAt: number | null;
}
