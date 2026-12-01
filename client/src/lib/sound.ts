/**
 * Zero-dependency sound engine.
 * All cues are synthesized with the Web Audio API — no MP3 assets.
 * Every entry point is a no-op when audio is unavailable (SSR, old browsers,
 * muted) so callers never need try/catch around UI events.
 */

const MUTE_KEY = "workoutapp.muted";

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;

function readMuted(): boolean {
  try {
    return globalThis.localStorage?.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

let muted = readMuted();

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    globalThis.localStorage?.setItem(MUTE_KEY, next ? "1" : "0");
  } catch {
    /* storage unavailable — keep in-memory value */
  }
}

export function toggleMuted(): boolean {
  setMuted(!muted);
  return muted;
}

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const ctor: AudioContextCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!ctor) return null;

  if (!ctx) {
    try {
      ctx = new ctor();
    } catch {
      return null;
    }
  }
  return ctx;
}

/** Call from a user gesture (Start Routine / first tap) to satisfy iOS autoplay rules. */
export function unlockAudio(): void {
  const context = getContext();
  if (!context) return;
  if (context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }
}

interface Note {
  freq: number;
  at: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

function playNotes(notes: Note[]): void {
  if (muted) return;
  const context = getContext();
  if (!context) return;
  if (context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }

  const start = context.currentTime + 0.01;

  for (const note of notes) {
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();
    oscillator.type = note.type ?? "sine";
    oscillator.frequency.setValueAtTime(note.freq, start + note.at);

    const peak = note.gain ?? 0.14;
    gainNode.gain.setValueAtTime(0.0001, start + note.at);
    gainNode.gain.exponentialRampToValueAtTime(peak, start + note.at + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, start + note.at + note.duration);

    oscillator.connect(gainNode);
    gainNode.connect(context.destination);
    oscillator.start(start + note.at);
    oscillator.stop(start + note.at + note.duration + 0.03);
  }
}

function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}

/** Subtle haptic tick for key toggles (set done, mute, saves). */
export function haptic(ms = 15): void {
  vibrate(ms);
}

/** Crisp rising double-tone when a set is checked off. */
export function playSetDone(): void {
  playNotes([
    { freq: 880, at: 0, duration: 0.09, type: "triangle" },
    { freq: 1320, at: 0.08, duration: 0.12, type: "triangle" },
  ]);
}

/** Distinct 3-note chord when every set of an exercise is done. */
export function playExerciseDone(): void {
  playNotes([
    { freq: 523.25, at: 0, duration: 0.16, type: "sine" },
    { freq: 659.25, at: 0.06, duration: 0.16, type: "sine" },
    { freq: 783.99, at: 0.12, duration: 0.22, type: "sine" },
  ]);
}

/** Triple beep + vibration when rest hits zero. */
export function playTimerFinished(): void {
  playNotes([
    { freq: 1046.5, at: 0, duration: 0.1, type: "square", gain: 0.1 },
    { freq: 1046.5, at: 0.18, duration: 0.1, type: "square", gain: 0.1 },
    { freq: 1046.5, at: 0.36, duration: 0.14, type: "square", gain: 0.1 },
  ]);
  vibrate([150, 80, 150]);
}

/** Upbeat 4-note fanfare on session finish. */
export function playWorkoutFinished(): void {
  playNotes([
    { freq: 523.25, at: 0, duration: 0.14, type: "triangle" },
    { freq: 659.25, at: 0.12, duration: 0.14, type: "triangle" },
    { freq: 783.99, at: 0.24, duration: 0.14, type: "triangle" },
    { freq: 1046.5, at: 0.36, duration: 0.3, type: "triangle" },
  ]);
}
