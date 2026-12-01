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

export type ExerciseCategory = "legs" | "abs" | "upper_body" | "back";

export type MuscleGroup =
  | "chest"
  | "back"
  | "lats"
  | "traps"
  | "rear_delts"
  | "upper_back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "quadriceps"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "core"
  | "abs"
  | "obliques"
  | "lower_abs";

export type Equipment = "dumbbell" | "bodyweight";

export type TrackingType = "weight_reps" | "reps_only" | "duration_sec";

export type RoutineCategory = ExerciseCategory | "custom";

export interface Exercise {
  id: number;
  slug: string;
  name: string;
  category: ExerciseCategory;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  trackingType: TrackingType;
  /** 1 = Easy, 2 = Medium, 3 = Hard. */
  difficultyRank: number;
  /** Strict Easy -> Hard ordering within a category. */
  sortOrder: number;
  defaultRestSec: number;
  createdAt: number;
}

export interface RoutineExercise {
  id: number;
  routineId: number;
  exerciseId: number;
  position: number;
  targetSets: number;
  targetReps: number | null;
  targetDurationSec: number | null;
  restSec: number;
}

export interface Routine {
  id: number;
  slug: string | null;
  name: string;
  description: string | null;
  category: RoutineCategory | null;
  isPreset: boolean;
  defaultExerciseRestSec: number;
  createdAt: number;
  updatedAt: number;
}

/** Routine plus its ordered exercise entries (list/detail API shape). */
export interface RoutineWithExercises extends Routine {
  exercises: Array<RoutineExercise & { exercise: Exercise }>;
}

export type SessionStatus = "in_progress" | "completed" | "discarded";

export interface WorkoutSession {
  id: number;
  routineId: number | null;
  routineName: string;
  status: SessionStatus;
  startedAt: number;
  finishedAt: number | null;
  durationSec: number;
  totalVolumeKg: number;
  totalReps: number;
  notes: string | null;
}

export interface WorkoutSet {
  id: number;
  sessionId: number;
  exerciseId: number;
  exerciseOrder: number;
  setNumber: number;
  weightKg: number;
  reps: number;
  durationSec: number;
  isCompleted: boolean;
  completedAt: number | null;
}

/** Compact exercise reference used inside routine previews. */
export interface ExercisePreview {
  exerciseId: number;
  name: string;
  difficultyRank: number;
  equipment: Equipment;
  trackingType: TrackingType;
}

/** GET /api/routines item. */
export interface RoutineSummary extends Routine {
  exerciseCount: number;
  estimatedSets: number;
  preview: ExercisePreview[];
}

/** GET /api/routines/:id and write responses. */
export interface RoutineDetail extends Routine {
  exercises: Array<RoutineExercise & { exercise: Exercise }>;
}

export interface RoutineExerciseInput {
  exerciseId: number;
  targetSets: number;
  targetReps: number | null;
  targetDurationSec: number | null;
  restSec: number;
}

export interface CreateRoutineInput {
  name: string;
  description?: string | null;
  defaultExerciseRestSec: number;
  exercises: RoutineExerciseInput[];
}

export type UpdateRoutineInput = Partial<CreateRoutineInput>;

export interface StartSessionInput {
  routineId: number;
}

export interface ActiveSessionResponse {
  session: SessionDetail | null;
}

/** A set as stored on a session (client-editable during the workout). */
export interface SessionSet {
  id: number;
  sessionId: number;
  exerciseId: number;
  exerciseOrder: number;
  setNumber: number;
  weightKg: number;
  reps: number;
  durationSec: number;
  isCompleted: boolean;
  completedAt: number | null;
}

/** Editable subset sent by PATCH /api/sessions/:id/sync. */
export interface SessionSetInput {
  exerciseId: number;
  exerciseOrder: number;
  setNumber: number;
  weightKg: number;
  reps: number;
  durationSec: number;
  isCompleted: boolean;
}

export interface SyncSessionInput {
  sets: SessionSetInput[];
}

export interface FinishSessionInput {
  notes?: string | null;
}

/** Last completed performance of the same exercise, for the Previous column. */
export interface PreviousSet {
  setNumber: number;
  weightKg: number;
  reps: number;
  durationSec: number;
}

export interface SessionExercise {
  exerciseId: number;
  position: number;
  exercise: Exercise;
  targetSets: number;
  targetReps: number | null;
  targetDurationSec: number | null;
  restSec: number;
  sets: SessionSet[];
  previousSets: PreviousSet[];
}

export interface SessionDetail extends WorkoutSession {
  /** Rest target between exercises, snapshotted from the routine. */
  defaultExerciseRestSec: number;
  exercises: SessionExercise[];
}

// --- Stats ----------------------------------------------------------------

export type StatsRange = "week" | "month" | "all";

export interface StatsDayCell {
  /** Local YYYY-MM-DD. */
  date: string;
  label: string;
  hasWorkout: boolean;
  sessionCount: number;
}

export interface StatsSummary {
  range: StatsRange;
  workoutsCount: number;
  totalDurationSec: number;
  totalVolumeKg: number;
  totalReps: number;
  activeDaysThisWeek: number;
  streakWeeks: number;
  currentWeekDays: StatsDayCell[];
}

export interface CalendarDayEntry {
  date: string;
  sessionIds: number[];
  totalDurationSec: number;
  totalVolumeKg: number;
  routineNames: string[];
}

export interface CalendarResponse {
  year: number;
  month: number;
  days: CalendarDayEntry[];
}

export interface HistoryExerciseSummary {
  exerciseId: number;
  name: string;
  trackingType: TrackingType;
  completedSets: number;
  totalReps: number;
  maxWeightKg: number;
  bestSetLabel: string;
}

export interface HistoryItem extends WorkoutSession {
  completedSets: number;
  totalSets: number;
  exercises: HistoryExerciseSummary[];
}

export interface HistoryResponse {
  sessions: HistoryItem[];
  total: number;
  hasMore: boolean;
  limit: number;
  offset: number;
}

// --- Export / backup ------------------------------------------------------

export interface ExportRoutineExercise {
  exerciseSlug: string | null;
  exerciseId: number;
  position: number;
  targetSets: number;
  targetReps: number | null;
  targetDurationSec: number | null;
  restSec: number;
}

export interface ExportRoutine extends Routine {
  exercises: ExportRoutineExercise[];
}

export interface ExportSessionSet {
  exerciseSlug: string | null;
  exerciseId: number;
  exerciseOrder: number;
  setNumber: number;
  weightKg: number;
  reps: number;
  durationSec: number;
  isCompleted: boolean;
  completedAt: number | null;
}

export interface ExportSession extends WorkoutSession {
  sets: ExportSessionSet[];
}

export interface ExportSnapshot {
  app: string;
  schemaVersion: number;
  exportedAt: string;
  counts: {
    routines: number;
    sessions: number;
    sets: number;
    exercises: number;
  };
  exercises: Exercise[];
  routines: ExportRoutine[];
  sessions: ExportSession[];
}
