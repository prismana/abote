import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dumbbell, Loader2, Plus, RotateCw } from "lucide-react";
import type { Exercise, RoutineDetail, RoutineSummary, WorkoutSession } from "@shared/types";
import {
  deleteRoutine,
  duplicateRoutine,
  getActiveSession,
  getExercises,
  getRoutine,
  getRoutines,
  startSession,
} from "../lib/api";
import RoutineCard from "../components/RoutineCard";
import RoutineEditorModal from "../components/RoutineEditorModal";
import { haptic, unlockAudio } from "../lib/sound";
import { toast } from "../lib/toast";

export default function WorkoutPage() {
  const navigate = useNavigate();

  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<RoutineDetail | null>(null);
  const [startingId, setStartingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [routineResponse, sessionResponse, exerciseResponse] = await Promise.all([
        getRoutines(),
        getActiveSession(),
        getExercises(),
      ]);
      setRoutines(routineResponse.routines);
      setActiveSession(sessionResponse.session);
      setExercises(exerciseResponse.exercises);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load your workout data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStart = async (routine: RoutineSummary) => {
    unlockAudio(); // must happen inside the user gesture (iOS autoplay policy)
    setStartingId(routine.id);
    setError(null);
    try {
      const { session } = await startSession(routine.id);
      navigate(`/exercise/${session.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start this routine");
    } finally {
      setStartingId(null);
    }
  };

  const handleEdit = async (routine: RoutineSummary) => {
    setError(null);
    try {
      const { routine: detail } = await getRoutine(routine.id);
      setEditing(detail);
      setEditorOpen(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not open this routine");
    }
  };

  const handleDuplicate = async (routine: RoutineSummary) => {
    setError(null);
    try {
      await duplicateRoutine(routine.id);
      await load();
      toast.success("Routine duplicated");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not duplicate this routine";
      setError(message);
      toast.error(message);
    }
  };

  const handleDelete = async (routine: RoutineSummary) => {
    setError(null);
    try {
      await deleteRoutine(routine.id);
      await load();
      toast.success("Routine deleted");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not delete this routine";
      setError(message);
      toast.error(message);
    }
  };

  const openNewRoutine = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const myRoutines = routines.filter((routine) => !routine.isPreset);
  const presetRoutines = routines.filter((routine) => routine.isPreset);

  return (
    <section className="px-4 pt-safe">
      <header className="flex items-start gap-3 pb-4 pt-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <Dumbbell size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold leading-tight">Workout</h1>
          <p className="truncate text-xs text-text-muted">Routines, library and quick start</p>
        </div>
        <button
          type="button"
          onClick={openNewRoutine}
          className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-accent px-3 text-xs font-semibold text-surface active:scale-[0.99]"
        >
          <Plus size={16} /> New Routine
        </button>
      </header>

      {activeSession && (
        <button
          type="button"
          onClick={() => navigate(`/exercise/${activeSession.id}`)}
          className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-left"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent">
            <RotateCw size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">Workout in progress — Resume</span>
            <span className="block truncate text-[11px] text-text-muted">
              {activeSession.routineName} · started {new Date(activeSession.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </span>
        </button>
      )}

      {error && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2">
          <p className="min-w-0 flex-1 break-words text-xs text-red-400">{error}</p>
          <button type="button" onClick={() => void load()} className="shrink-0 text-xs font-semibold text-red-400 underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-text-muted">
          <Loader2 size={16} className="animate-spin" /> Loading routines…
        </div>
      ) : (
        <>
          <section className="mb-5">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">My Routines</h2>
              <span className="text-[11px] text-text-muted">{myRoutines.length}</span>
            </div>

            {myRoutines.length === 0 ? (
              <button
                type="button"
                onClick={openNewRoutine}
                className="w-full rounded-2xl border border-dashed border-border-subtle px-4 py-6 text-center text-xs text-text-muted"
              >
                No custom routines yet — <span className="font-semibold text-accent">create one</span> or duplicate a preset.
              </button>
            ) : (
              <div className="space-y-3">
                {myRoutines.map((routine) => (
                  <RoutineCard
                    key={routine.id}
                    routine={routine}
                    busy={startingId === routine.id}
                    onStart={handleStart}
                    onEdit={handleEdit}
                    onDuplicate={handleDuplicate}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">Preset Routines</h2>
              <span className="text-[11px] text-text-muted">{presetRoutines.length}</span>
            </div>
            <div className="space-y-3">
              {presetRoutines.map((routine) => (
                <RoutineCard
                  key={routine.id}
                  routine={routine}
                  busy={startingId === routine.id}
                  onStart={handleStart}
                  onEdit={handleEdit}
                  onDuplicate={handleDuplicate}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </section>
        </>
      )}

      <RoutineEditorModal
        open={editorOpen}
        initial={editing}
        exercises={exercises}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          setEditorOpen(false);
          setEditing(null);
          haptic(20);
          toast.success("Routine saved");
          void load();
        }}
      />
    </section>
  );
}
