import type { SessionDetail, SessionSetInput } from "@shared/types";

const DRAFT_PREFIX = "workoutapp.draft.";

export interface SessionDraft {
  sessionId: number;
  savedAt: number;
  sets: SessionSetInput[];
}

export function draftKey(sessionId: number): string {
  return `${DRAFT_PREFIX}${sessionId}`;
}

export function saveDraft(session: SessionDetail): void {
  try {
    const draft: SessionDraft = {
      sessionId: session.id,
      savedAt: Date.now(),
      sets: toSetInputs(session),
    };
    globalThis.localStorage?.setItem(draftKey(session.id), JSON.stringify(draft));
  } catch {
    /* storage full or unavailable — server sync is still authoritative */
  }
}

export function loadDraft(sessionId: number): SessionDraft | null {
  try {
    const raw = globalThis.localStorage?.getItem(draftKey(sessionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionDraft;
    return parsed.sessionId === sessionId && Array.isArray(parsed.sets) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearDraft(sessionId: number): void {
  try {
    globalThis.localStorage?.removeItem(draftKey(sessionId));
  } catch {
    /* ignore */
  }
}

export function toSetInputs(session: SessionDetail): SessionSetInput[] {
  return session.exercises.flatMap((entry) =>
    entry.sets.map((set) => ({
      exerciseId: entry.exerciseId,
      exerciseOrder: entry.position,
      setNumber: set.setNumber,
      weightKg: set.weightKg,
      reps: set.reps,
      durationSec: set.durationSec,
      isCompleted: set.isCompleted,
    })),
  );
}

/**
 * Merge a local draft back into a freshly fetched session: the server owns the
 * structure (exercises/targets), the draft owns the values the user typed.
 */
export function applyDraft(session: SessionDetail, draft: SessionDraft): SessionDetail {
  const byKey = new Map(draft.sets.map((set) => [`${set.exerciseId}:${set.setNumber}`, set] as const));

  return {
    ...session,
    exercises: session.exercises.map((entry) => ({
      ...entry,
      sets: entry.sets.map((set) => {
        const saved = byKey.get(`${entry.exerciseId}:${set.setNumber}`);
        if (!saved) return set;
        return {
          ...set,
          weightKg: saved.weightKg,
          reps: saved.reps,
          durationSec: saved.durationSec,
          isCompleted: saved.isCompleted,
        };
      }),
    })),
  };
}
