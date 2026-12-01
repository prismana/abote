import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Cloud,
  CloudOff,
  Flag,
  Loader2,
  Plus,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { SessionDetail, SessionExercise } from "@shared/types";
import { discardSession, finishSession, getSession, syncSession } from "../lib/api";
import { formatClock, previousLabel } from "../lib/format";
import { applyDraft, clearDraft, loadDraft, saveDraft, toSetInputs } from "../lib/sessionDraft";
import { isMuted, haptic, playExerciseDone, playSetDone, playTimerFinished, playWorkoutFinished, toggleMuted } from "../lib/sound";
import { toast } from "../lib/toast";
import { CATEGORY_LABELS, difficultyLabel, EQUIPMENT_LABELS } from "../lib/labels";
import ConfirmSheet from "../components/ConfirmSheet";
import FinishSessionModal from "../components/FinishSessionModal";
import RestTimerBar from "../components/RestTimerBar";

type SaveState = "idle" | "saving" | "saved" | "error";

interface RestState {
  mode: "set" | "exercise";
  /** Wall-clock end; null while paused. */
  endsAt: number | null;
  frozenMs: number | null;
  durationMs: number;
}

interface HoldState {
  exerciseId: number;
  setNumber: number;
  startedAt: number;
  targetSec: number;
}

export default function ExerciseModePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const id = Number(sessionId);

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [edits, setEdits] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [rest, setRest] = useState<RestState | null>(null);
  const [hold, setHold] = useState<HoldState | null>(null);
  const [muted, setMutedState] = useState(() => isMuted());
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const sessionRef = useRef<SessionDetail | null>(null);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // ---- load -------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    if (!Number.isInteger(id) || id <= 0) {
      setError("Invalid session");
      setLoading(false);
      return;
    }

    void (async () => {
      try {
        const { session: loaded } = await getSession(id);
        if (cancelled) return;

        let next = loaded;
        const draft = loadDraft(id);
        if (draft && draft.savedAt >= loaded.startedAt && loaded.status === "in_progress") {
          next = applyDraft(loaded, draft);
        }
        setSession(next);
        setNotes(next.notes ?? "");
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load this session");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // ---- wall-clock tick (elapsed + rest are derived, never counted) -------
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, 250);
    const onVisibility = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // ---- rest timer completion --------------------------------------------
  useEffect(() => {
    if (!rest || rest.endsAt === null) return;
    if (rest.endsAt - now <= 0) {
      playTimerFinished();
      setRest(null);
    }
  }, [now, rest]);

  // ---- autosave + debounced server sync ---------------------------------
  useEffect(() => {
    const current = sessionRef.current;
    if (!current || current.status !== "in_progress" || edits === 0) return;

    saveDraft(current);
    setSaveState("saving");
    const timer = setTimeout(() => {
      const latest = sessionRef.current;
      if (!latest || latest.status !== "in_progress") return;
      syncSession(latest.id, toSetInputs(latest))
        .then(() => setSaveState("saved"))
        .catch(() => {
          setSaveState("error");
          toast.error("Couldn't sync — progress saved on this device");
        });
    }, 500);

    return () => clearTimeout(timer);
  }, [edits]);

  // ---- screen wake lock --------------------------------------------------
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;

    const acquire = async () => {
      try {
        if (document.visibilityState !== "visible" || sentinel) return;
        const lock = await navigator.wakeLock?.request("screen");
        sentinel = lock ? { release: () => lock.release() } : null;
      } catch {
        /* wake lock unsupported or denied */
      }
    };

    void acquire();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        sentinel = null;
        void acquire();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);

  // ---- derived -----------------------------------------------------------
  const elapsedSec = session ? Math.max(0, Math.floor((now - session.startedAt) / 1000)) : 0;

  const summary = useMemo(() => {
    const exercises = session?.exercises ?? [];
    const allSets = exercises.flatMap((entry) => entry.sets);
    const completed = allSets.filter((set) => set.isCompleted);
    return {
      durationSec: elapsedSec,
      completedSets: completed.length,
      totalSets: allSets.length,
      volumeKg: completed.reduce((sum, set) => sum + set.weightKg * set.reps, 0),
      reps: completed.reduce((sum, set) => sum + set.reps, 0),
    };
  }, [session, elapsedSec]);

  const restRemainingMs = rest
    ? Math.min(rest.durationMs, Math.max(0, rest.endsAt !== null ? rest.endsAt - now : (rest.frozenMs ?? 0)))
    : 0;

  // ---- mutations ---------------------------------------------------------
  const mutate = useCallback((updater: (current: SessionDetail) => SessionDetail) => {
    setSession((current) => (current ? updater(current) : current));
    setEdits((value) => value + 1);
  }, []);

  const startRest = useCallback((mode: "set" | "exercise", seconds: number) => {
    const ms = Math.max(5, Math.round(seconds)) * 1000;
    setRest({ mode, endsAt: Date.now() + ms, frozenMs: null, durationMs: ms });
  }, []);

  const adjustRest = (deltaSec: number) => {
    setRest((current) => {
      if (!current) return current;
      const deltaMs = deltaSec * 1000;
      const durationMs = Math.max(5000, current.durationMs + deltaMs);
      if (current.endsAt !== null) {
        return { ...current, endsAt: Math.max(Date.now() + 500, current.endsAt + deltaMs), durationMs };
      }
      return { ...current, frozenMs: Math.max(0, (current.frozenMs ?? 0) + deltaMs), durationMs };
    });
  };

  const togglePause = () => {
    setRest((current) => {
      if (!current) return current;
      if (current.endsAt !== null) {
        return { ...current, frozenMs: Math.max(0, current.endsAt - Date.now()), endsAt: null };
      }
      return { ...current, endsAt: Date.now() + (current.frozenMs ?? 0), frozenMs: null };
    });
  };

  const patchSet = (exerciseId: number, setNumber: number, patch: { weightKg?: number; reps?: number; durationSec?: number }) => {
    mutate((current) => ({
      ...current,
      exercises: current.exercises.map((entry) =>
        entry.exerciseId !== exerciseId
          ? entry
          : {
              ...entry,
              sets: entry.sets.map((set) => (set.setNumber === setNumber ? { ...set, ...patch } : set)),
            },
      ),
    }));
  };

  const afterSetCompleted = (entry: SessionExercise, setNumber: number) => {
    const allDone = entry.sets.every((set) => (set.setNumber === setNumber ? true : set.isCompleted));
    if (allDone) {
      playExerciseDone();
      startRest("exercise", sessionRef.current?.defaultExerciseRestSec ?? 90);
      return;
    }
    playSetDone();
    startRest("set", entry.restSec);
  };

  const toggleDone = (entry: SessionExercise, setNumber: number) => {
    const target = entry.sets.find((set) => set.setNumber === setNumber);
    if (!target) return;
    const nextCompleted = !target.isCompleted;

    mutate((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) =>
        exercise.exerciseId !== entry.exerciseId
          ? exercise
          : {
              ...exercise,
              sets: exercise.sets.map((set) =>
                set.setNumber === setNumber
                  ? { ...set, isCompleted: nextCompleted, completedAt: nextCompleted ? Date.now() : null }
                  : set,
              ),
            },
      ),
    }));

    if (nextCompleted) {
      haptic(12);
      afterSetCompleted(entry, setNumber);
    }
  };
  const addSet = (entry: SessionExercise) => {
    const last = entry.sets[entry.sets.length - 1];
    const nextNumber = (last?.setNumber ?? entry.sets.length) + 1;
    mutate((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) =>
        exercise.exerciseId !== entry.exerciseId
          ? exercise
          : {
              ...exercise,
              sets: [
                ...exercise.sets,
                {
                  id: -Date.now(),
                  sessionId: current.id,
                  exerciseId: entry.exerciseId,
                  exerciseOrder: entry.position,
                  setNumber: nextNumber,
                  weightKg: last?.weightKg ?? 0,
                  reps: last?.reps ?? 0,
                  durationSec: last?.durationSec ?? entry.targetDurationSec ?? 0,
                  isCompleted: false,
                  completedAt: null,
                },
              ],
            },
      ),
    }));
  };

  const removeLastSet = (entry: SessionExercise) => {
    if (entry.sets.length <= 1) return;
    const last = entry.sets[entry.sets.length - 1];
    if (!last || last.isCompleted) return;
    mutate((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) =>
        exercise.exerciseId !== entry.exerciseId ? exercise : { ...exercise, sets: exercise.sets.filter((set) => set.setNumber !== last.setNumber) },
      ),
    }));
  };

  const startHold = (entry: SessionExercise, setNumber: number, targetSec: number) => {
    setHold({ exerciseId: entry.exerciseId, setNumber, startedAt: Date.now(), targetSec });
  };

  useEffect(() => {
    if (!hold) return;
    const elapsed = (now - hold.startedAt) / 1000;
    if (elapsed < hold.targetSec) return;

    const entry = sessionRef.current?.exercises.find((exercise) => exercise.exerciseId === hold.exerciseId);
    setHold(null);
    if (!entry) return;
    const target = entry.sets.find((set) => set.setNumber === hold.setNumber);
    if (!target) return;
    patchSet(hold.exerciseId, hold.setNumber, { durationSec: hold.targetSec });
    if (!target.isCompleted) {
      toggleDone(entry, hold.setNumber);
    } else {
      playTimerFinished();
    }
  }, [now, hold, patchSet]);

  // ---- session controls --------------------------------------------------
  const handleFinish = async () => {
    const current = sessionRef.current;
    if (!current) return;
    setSubmitting(true);
    setError(null);
    try {
      if (edits > 0) {
        await syncSession(current.id, toSetInputs(current));
      }
      await finishSession(current.id, { notes: notes.trim() || null });
      clearDraft(current.id);
      playWorkoutFinished();
      haptic(30);
      toast.success("Workout saved");
      navigate("/stats", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not finish the session");
      setSubmitting(false);
    }
  };

  const handleDiscard = async () => {
    const current = sessionRef.current;
    if (!current) return;
    setSubmitting(true);
    try {
      await discardSession(current.id);
      clearDraft(current.id);
      toast.info("Workout discarded");
      navigate("/", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not discard the session");
      setSubmitting(false);
      setDiscardOpen(false);
    }
  };

  // ---- render ------------------------------------------------------------
  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-2 text-sm text-text-muted">
        <Loader2 size={18} className="animate-spin" /> Loading session…
      </div>
    );
  }

  if (!session) {
    return (
      <div className="px-4 pt-safe">
        <div className="mt-10 rounded-2xl border border-border-subtle bg-surface-raised p-5 text-center">
          <p className="text-sm text-text-muted">{error ?? "Session not found."}</p>
          <button type="button" onClick={() => navigate("/")} className="mt-3 min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-surface">
            Back to workout
          </button>
        </div>
      </div>
    );
  }

  const isActive = session.status === "in_progress";

  return (
    <div className={`min-h-dvh ${rest ? "pb-44" : "pb-32"}`}>
      <header className="sticky top-0 z-20 border-b border-border-subtle bg-surface/95 px-4 pb-2 pt-safe backdrop-blur">
        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="touch-target -ml-2 flex size-11 items-center justify-center rounded-xl text-text-muted"
            aria-label="Back to workout list"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold leading-tight">{session.routineName}</h1>
            <p className="text-[10px] text-text-muted">
              {saveState === "saving" && "Saving…"}
              {saveState === "saved" && "Saved"}
              {saveState === "error" && "Offline — changes kept locally"}
              {saveState === "idle" && `${summary.completedSets}/${summary.totalSets} sets done`}
            </p>
          </div>
          {saveState === "error" ? <CloudOff size={16} className="text-red-400" /> : <Cloud size={16} className="text-text-muted" />}
          <button
            type="button"
            onClick={() => {
              haptic(12);
              setMutedState(toggleMuted());
            }}
            className="touch-target flex size-11 items-center justify-center rounded-xl text-text-muted"
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            aria-pressed={muted}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setFinishOpen(true)}
          disabled={!isActive}
          className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-surface disabled:opacity-60"
        >
          <Flag size={16} /> Finish Exercise Session
        </button>

        <div className="mt-1.5 flex items-center justify-between">
          <p className="text-[10px] uppercase tracking-widest text-text-muted">Elapsed</p>
          <p className="text-lg font-semibold tabular-nums leading-none" aria-live="off">
            {formatClock(elapsedSec)}
          </p>
          <button
            type="button"
            onClick={() => startRest("set", session.defaultExerciseRestSec)}
            className="flex min-h-11 items-center gap-1 rounded-lg bg-surface-muted px-2 text-[10px] font-semibold text-text-muted"
            aria-label="Start manual rest timer"
          >
            <Timer size={13} /> Rest
          </button>
        </div>
      </header>

      {error && <p className="mx-4 mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>}

      <div className="space-y-3 px-4 pt-3">
        {session.exercises.map((entry) => {
          const completed = entry.sets.filter((set) => set.isCompleted).length;
          const allDone = completed === entry.sets.length;
          const lastSet = entry.sets[entry.sets.length - 1];
          const isDuration = entry.exercise.trackingType === "duration_sec";

          return (
            <article
              key={entry.exerciseId}
              className={`rounded-2xl border bg-surface-raised p-3 ${allDone ? "border-accent/50" : "border-border-subtle"}`}
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold">{entry.exercise.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-text-muted">
                    <span className="rounded bg-surface-muted px-1.5 py-0.5">{CATEGORY_LABELS[entry.exercise.category]}</span>
                    <span className="rounded bg-surface-muted px-1.5 py-0.5">{EQUIPMENT_LABELS[entry.exercise.equipment]}</span>
                    <span className="rounded bg-surface-muted px-1.5 py-0.5">{difficultyLabel(entry.exercise.difficultyRank)}</span>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold tabular-nums ${allDone ? "bg-accent/20 text-accent" : "bg-surface-muted text-text-muted"}`}>
                  {completed}/{entry.sets.length} sets
                </span>
              </div>

              <div className="mt-2 grid grid-cols-[30px_minmax(0,1fr)_58px_58px_44px] items-center gap-1.5 text-[10px] uppercase tracking-wide text-text-muted">
                <span>Set</span>
                <span>Previous</span>
                <span className="text-center">{isDuration ? "Sec" : "Kg"}</span>
                <span className="text-center">{isDuration ? "—" : "Reps"}</span>
                <span className="text-center">Done</span>
              </div>

              <ul className="mt-1 space-y-1">
                {entry.sets.map((set) => {
                  const previous = entry.previousSets.find((row) => row.setNumber === set.setNumber);
                  const isHolding = hold?.exerciseId === entry.exerciseId && hold.setNumber === set.setNumber;
                  const holdRemaining = isHolding ? Math.max(0, Math.ceil(hold.targetSec - (now - hold.startedAt) / 1000)) : 0;

                  return (
                    <li key={set.setNumber} className="grid grid-cols-[30px_minmax(0,1fr)_58px_58px_44px] items-center gap-1.5">
                      <span className="text-[11px] tabular-nums text-text-muted">{set.setNumber}</span>
                      <span className="truncate text-[11px] text-text-muted" title={previousLabel(previous, entry.exercise.trackingType)}>
                        {previousLabel(previous, entry.exercise.trackingType)}
                      </span>

                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min={0}
                        value={isDuration ? set.durationSec : set.weightKg === 0 ? "" : set.weightKg}
                        disabled={!isActive}
                        onChange={(event) => {
                          const raw = event.target.value;
                          const value = raw === "" ? 0 : Number(raw);
                          if (Number.isNaN(value)) return;
                          patchSet(entry.exerciseId, set.setNumber, isDuration ? { durationSec: value } : { weightKg: value });
                        }}
                        onFocus={(event) => event.currentTarget.select()}
                        aria-label={`${entry.exercise.name} set ${set.setNumber} ${isDuration ? "seconds" : "kilograms"}`}
                        className="h-11 min-w-0 rounded-lg border border-border-subtle bg-surface text-center text-sm tabular-nums focus:border-accent focus:outline-none disabled:opacity-50"
                      />

                      {isDuration ? (
                        <button
                          type="button"
                          onClick={() => (isHolding ? setHold(null) : startHold(entry, set.setNumber, entry.targetDurationSec ?? 45))}
                          disabled={!isActive}
                          className={`flex h-11 min-w-0 items-center justify-center rounded-lg text-[11px] font-semibold ${
                            isHolding ? "bg-accent text-surface" : "bg-surface-muted text-text-muted"
                          }`}
                          aria-label={`${isHolding ? "Stop" : "Start"} hold timer for set ${set.setNumber}`}
                        >
                          {isHolding ? formatClock(holdRemaining) : <Timer size={15} />}
                        </button>
                      ) : (
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={set.reps === 0 ? "" : set.reps}
                          disabled={!isActive}
                          onChange={(event) => {
                            const raw = event.target.value;
                            const value = raw === "" ? 0 : Number(raw);
                            if (Number.isNaN(value)) return;
                            patchSet(entry.exerciseId, set.setNumber, { reps: value });
                          }}
                          onFocus={(event) => event.currentTarget.select()}
                          aria-label={`${entry.exercise.name} set ${set.setNumber} reps`}
                          className="h-11 min-w-0 rounded-lg border border-border-subtle bg-surface text-center text-sm tabular-nums focus:border-accent focus:outline-none disabled:opacity-50"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => toggleDone(entry, set.setNumber)}
                        disabled={!isActive}
                        aria-pressed={set.isCompleted}
                        aria-label={`${set.isCompleted ? "Unmark" : "Complete"} ${entry.exercise.name} set ${set.setNumber}`}
                        className={`flex size-11 items-center justify-center rounded-lg border transition-colors ${
                          set.isCompleted ? "border-accent bg-accent text-surface" : "border-border-subtle bg-surface text-text-muted"
                        } disabled:opacity-50`}
                      >
                        <Check size={18} strokeWidth={3} />
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addSet(entry)}
                  disabled={!isActive}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg bg-surface-muted text-[11px] font-semibold text-text-muted disabled:opacity-40"
                >
                  <Plus size={14} /> Add Set
                </button>
                {lastSet && !lastSet.isCompleted && entry.sets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLastSet(entry)}
                    disabled={!isActive}
                    className="flex min-h-11 items-center justify-center gap-1 rounded-lg bg-red-500/10 px-3 text-[11px] font-semibold text-red-400 disabled:opacity-40"
                    aria-label={`Remove last set of ${entry.exercise.name}`}
                  >
                    <Trash2 size={14} /> Remove
                  </button>
                )}
              </div>
            </article>
          );
        })}

        <button
          type="button"
          onClick={() => setDiscardOpen(true)}
          disabled={!isActive}
          className="mb-4 min-h-12 w-full rounded-xl border border-red-500/40 bg-red-500/10 text-sm font-semibold text-red-400 disabled:opacity-40"
        >
          Discard Session
        </button>

        {!isActive && (
          <button
            type="button"
            onClick={() => navigate("/")}
            className="mb-4 min-h-12 w-full rounded-xl bg-surface-muted text-sm font-semibold text-text-muted"
          >
            This session is closed — back to workouts
          </button>
        )}
      </div>

      {rest && (
        <RestTimerBar
          mode={rest.mode}
          remainingMs={restRemainingMs}
          totalMs={rest.durationMs}
          paused={rest.endsAt === null}
          onAdjust={adjustRest}
          onTogglePause={togglePause}
          onSkip={() => setRest(null)}
        />
      )}

      <FinishSessionModal
        open={finishOpen}
        summary={summary}
        notes={notes}
        saving={submitting}
        onChangeNotes={setNotes}
        onCancel={() => setFinishOpen(false)}
        onConfirm={() => void handleFinish()}
      />

      <ConfirmSheet
        open={discardOpen}
        title="Discard this workout?"
        message="Unsaved progress will be lost. This workout will not appear in your stats."
        confirmLabel="Discard"
        destructive
        busy={submitting}
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => void handleDiscard()}
      />
    </div>
  );
}
