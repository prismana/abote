import { sql } from "drizzle-orm";
import type { Db } from "./index";
import { db as defaultDb, sqlite } from "./index";
import { exercises, routineExercises, routines } from "./schema";
import type { ExerciseCategory, Equipment, MuscleGroup, TrackingType } from "../../shared/types";

interface SeedExercise {
  slug: string;
  name: string;
  category: ExerciseCategory;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  trackingType: TrackingType;
  difficultyRank: 1 | 2 | 3;
}

/** 54 exercises, ordered Easy -> Hard inside every category. Index = sortOrder - 1. */
const SEED_EXERCISES: SeedExercise[] = [
  // --- Legs (19) -----------------------------------------------------------
  { slug: "bird-dog", name: "Bird Dog", category: "legs", muscleGroup: "glutes", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "fire-hydrant", name: "Fire Hydrant", category: "legs", muscleGroup: "glutes", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "glute-kickback-floor", name: "Glute Kickback on Floor", category: "legs", muscleGroup: "glutes", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "lateral-leg-raises", name: "Lateral Leg Raises", category: "legs", muscleGroup: "glutes", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "glute-bridge", name: "Glute Bridge", category: "legs", muscleGroup: "glutes", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "standing-calf-raise", name: "Standing Calf Raise", category: "legs", muscleGroup: "calves", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "squat", name: "Squat", category: "legs", muscleGroup: "quadriceps", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "lunge", name: "Lunge", category: "legs", muscleGroup: "quadriceps", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "lateral-lunge", name: "Lateral Lunge", category: "legs", muscleGroup: "quadriceps", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "single-leg-glute-bridge", name: "Single-Leg Glute Bridge", category: "legs", muscleGroup: "glutes", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "single-leg-standing-calf-raise", name: "Single-Leg Standing Calf Raise", category: "legs", muscleGroup: "calves", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "standing-calf-raise-dumbbell", name: "Standing Calf Raise (Dumbbell)", category: "legs", muscleGroup: "calves", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "goblet-squat-dumbbell", name: "Goblet Squat (Dumbbell)", category: "legs", muscleGroup: "quadriceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "squat-dumbbell", name: "Squat (Dumbbell)", category: "legs", muscleGroup: "quadriceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "lunge-dumbbell", name: "Lunge (Dumbbell)", category: "legs", muscleGroup: "quadriceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "reverse-lunge-dumbbell", name: "Reverse Lunge (Dumbbell)", category: "legs", muscleGroup: "quadriceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 3 },
  { slug: "jump-squat", name: "Jump Squat", category: "legs", muscleGroup: "quadriceps", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 3 },
  { slug: "romanian-deadlift-dumbbell", name: "Romanian Deadlift (Dumbbell)", category: "legs", muscleGroup: "hamstrings", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 3 },
  { slug: "deadlift-dumbbell", name: "Deadlift (Dumbbell)", category: "legs", muscleGroup: "glutes", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 3 },

  // --- Abs (11) ------------------------------------------------------------
  { slug: "dead-bug", name: "Dead Bug", category: "abs", muscleGroup: "core", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "heel-taps", name: "Heel Taps", category: "abs", muscleGroup: "obliques", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "crunch", name: "Crunch", category: "abs", muscleGroup: "abs", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "plank", name: "Plank", category: "abs", muscleGroup: "core", equipment: "bodyweight", trackingType: "duration_sec", difficultyRank: 1 },
  { slug: "toe-touch", name: "Toe Touch", category: "abs", muscleGroup: "abs", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "lying-knee-raise", name: "Lying Knee Raise", category: "abs", muscleGroup: "lower_abs", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "bicycle-crunch", name: "Bicycle Crunch", category: "abs", muscleGroup: "obliques", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "flutter-kicks", name: "Flutter Kicks", category: "abs", muscleGroup: "lower_abs", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "ab-scissors", name: "Ab Scissors", category: "abs", muscleGroup: "lower_abs", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 3 },
  { slug: "lying-leg-raise", name: "Lying Leg Raise", category: "abs", muscleGroup: "lower_abs", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 3 },
  { slug: "v-up", name: "V-Up", category: "abs", muscleGroup: "abs", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 3 },

  // --- Upper Body (19) -----------------------------------------------------
  { slug: "floor-triceps-dip", name: "Floor Triceps Dip", category: "upper_body", muscleGroup: "triceps", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 1 },
  { slug: "bicep-curl-dumbbell", name: "Bicep Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 1 },
  { slug: "hammer-curl-dumbbell", name: "Hammer Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 1 },
  { slug: "cross-body-hammer-curl-dumbbell", name: "Cross-Body Hammer Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 1 },
  { slug: "pinwheel-curl-dumbbell", name: "Pinwheel Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 1 },
  { slug: "concentration-curl-dumbbell", name: "Concentration Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "waiter-curl-dumbbell", name: "Waiter Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "reverse-curl-dumbbell", name: "Reverse Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "zottman-curl-dumbbell", name: "Zottman Curl (Dumbbell)", category: "upper_body", muscleGroup: "biceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "front-raise-dumbbell", name: "Front Raise (Dumbbell)", category: "upper_body", muscleGroup: "shoulders", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "lateral-raise-dumbbell", name: "Lateral Raise (Dumbbell)", category: "upper_body", muscleGroup: "shoulders", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "triceps-extension-dumbbell", name: "Triceps Extension (Dumbbell)", category: "upper_body", muscleGroup: "triceps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "upright-row-dumbbell", name: "Upright Row (Dumbbell)", category: "upper_body", muscleGroup: "shoulders", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "floor-press-dumbbell", name: "Floor Press (Dumbbell)", category: "upper_body", muscleGroup: "chest", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "shoulder-press-dumbbell-seated", name: "Shoulder Press (Dumbbell, Seated)", category: "upper_body", muscleGroup: "shoulders", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "push-ups", name: "Push-Ups", category: "upper_body", muscleGroup: "chest", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 2 },
  { slug: "overhead-press-dumbbell-standing", name: "Overhead Press (Dumbbell, Standing)", category: "upper_body", muscleGroup: "shoulders", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 3 },
  { slug: "diamond-push-up", name: "Diamond Push-Up", category: "upper_body", muscleGroup: "triceps", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 3 },
  { slug: "pike-push-up", name: "Pike Push-Up", category: "upper_body", muscleGroup: "shoulders", equipment: "bodyweight", trackingType: "reps_only", difficultyRank: 3 },

  // --- Back (5) ------------------------------------------------------------
  { slug: "shrug-dumbbell", name: "Shrug (Dumbbell)", category: "back", muscleGroup: "traps", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 1 },
  { slug: "rear-delt-reverse-fly-dumbbell", name: "Rear Delt Reverse Fly (Dumbbell)", category: "back", muscleGroup: "rear_delts", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "dumbbell-row", name: "Dumbbell Row (Dumbbell)", category: "back", muscleGroup: "lats", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 2 },
  { slug: "bent-over-row-dumbbell", name: "Bent-Over Row (Dumbbell)", category: "back", muscleGroup: "upper_back", equipment: "dumbbell", trackingType: "weight_reps", difficultyRank: 3 },
  { slug: "dead-hang", name: "Dead Hang", category: "back", muscleGroup: "lats", equipment: "bodyweight", trackingType: "duration_sec", difficultyRank: 3 },
];

/** Long-duration holds get a real starting target instead of a rep count. */
const DURATION_TARGETS: Record<string, number> = { plank: 45, "dead-hang": 30 };

interface SeedRoutine {
  slug: string;
  name: string;
  description: string;
  category: ExerciseCategory;
  exerciseSlugs: string[];
}

const SEED_ROUTINES: SeedRoutine[] = [
  {
    slug: "preset-legs",
    name: "Leg Exercise",
    description: "Balanced leg progression: glutes, quads, hamstrings and calves.",
    category: "legs",
    exerciseSlugs: [
      "glute-bridge",
      "squat",
      "lunge",
      "goblet-squat-dumbbell",
      "standing-calf-raise-dumbbell",
      "reverse-lunge-dumbbell",
      "romanian-deadlift-dumbbell",
    ],
  },
  {
    slug: "preset-upper",
    name: "Upper Exercise",
    description: "Triceps, biceps, shoulders and chest in one upper-body block.",
    category: "upper_body",
    exerciseSlugs: [
      "floor-triceps-dip",
      "bicep-curl-dumbbell",
      "lateral-raise-dumbbell",
      "floor-press-dumbbell",
      "overhead-press-dumbbell-standing",
      "push-ups",
      "diamond-push-up",
    ],
  },
  {
    slug: "preset-back",
    name: "Back Exercise",
    description: "Traps, rear delts, lats and upper back — pull-focused.",
    category: "back",
    exerciseSlugs: ["shrug-dumbbell", "rear-delt-reverse-fly-dumbbell", "dumbbell-row", "bent-over-row-dumbbell", "dead-hang"],
  },
  {
    slug: "preset-abs",
    name: "Abs Exercise",
    description: "Core stability to hard flexion, easy to advanced.",
    category: "abs",
    exerciseSlugs: ["dead-bug", "crunch", "plank", "bicycle-crunch", "lying-leg-raise", "v-up"],
  },
];

export function seed(target: Db = defaultDb): { exercises: number; routines: number } {
  const categoryCounters = new Map<ExerciseCategory, number>();
  const exerciseMeta = new Map<string, SeedExercise>();

  for (const exercise of SEED_EXERCISES) {
    const next = (categoryCounters.get(exercise.category) ?? 0) + 1;
    categoryCounters.set(exercise.category, next);
    exerciseMeta.set(exercise.slug, exercise);

    target
      .insert(exercises)
      .values({
        slug: exercise.slug,
        name: exercise.name,
        category: exercise.category,
        muscleGroup: exercise.muscleGroup,
        equipment: exercise.equipment,
        trackingType: exercise.trackingType,
        difficultyRank: exercise.difficultyRank,
        sortOrder: next,
        defaultRestSec: exercise.trackingType === "duration_sec" ? 45 : 60,
        createdAt: Date.now(),
      })
      .onConflictDoUpdate({
        target: exercises.slug,
        set: {
          name: exercise.name,
          category: exercise.category,
          muscleGroup: exercise.muscleGroup,
          equipment: exercise.equipment,
          trackingType: exercise.trackingType,
          difficultyRank: exercise.difficultyRank,
          sortOrder: next,
        },
      })
      .run();
  }

  const exerciseRows = target.select({ id: exercises.id, slug: exercises.slug, trackingType: exercises.trackingType, defaultRestSec: exercises.defaultRestSec }).from(exercises).all();
  const idBySlug = new Map(exerciseRows.map((row) => [row.slug, row] as const));

  for (const routine of SEED_ROUTINES) {
    const timestamp = Date.now();
    target
      .insert(routines)
      .values({
        slug: routine.slug,
        name: routine.name,
        description: routine.description,
        category: routine.category,
        isPreset: true,
        defaultExerciseRestSec: 90,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .onConflictDoUpdate({
        target: routines.slug,
        set: {
          name: routine.name,
          description: routine.description,
          category: routine.category,
          isPreset: true,
          updatedAt: timestamp,
        },
      })
      .run();

    const routineRow = target.select({ id: routines.id }).from(routines).where(sql`${routines.slug} = ${routine.slug}`).get();
    if (!routineRow) throw new Error(`Seed failed to create routine ${routine.slug}`);

    // Presets are seed-owned: replace their entries so the seed stays idempotent.
    target.delete(routineExercises).where(sql`${routineExercises.routineId} = ${routineRow.id}`).run();

    routine.exerciseSlugs.forEach((slug, index) => {
      const exercise = idBySlug.get(slug);
      if (!exercise) throw new Error(`Seed references unknown exercise slug: ${slug}`);
      if (!exerciseMeta.has(slug)) throw new Error(`Seed routine ${routine.slug} references unseeded exercise ${slug}`);

      target
        .insert(routineExercises)
        .values({
          routineId: routineRow.id,
          exerciseId: exercise.id,
          position: index + 1,
          targetSets: 3,
          targetReps: exercise.trackingType === "duration_sec" ? null : exercise.trackingType === "weight_reps" ? 10 : 12,
          targetDurationSec: exercise.trackingType === "duration_sec" ? (DURATION_TARGETS[slug] ?? 45) : null,
          restSec: exercise.defaultRestSec,
        })
        .run();
    });
  }

  const exerciseCount = target.select({ count: sql<number>`count(*)` }).from(exercises).get()?.count ?? 0;
  const routineCount = target.select({ count: sql<number>`count(*)` }).from(routines).get()?.count ?? 0;

  return { exercises: exerciseCount, routines: routineCount };
}

if (import.meta.main) {
  const result = seed();
  console.log(`[seed] exercises=${result.exercises} routines=${result.routines}`);
  sqlite.close();
}
