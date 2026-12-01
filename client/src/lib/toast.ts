export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
const listeners = new Set<Listener>();
let nextId = 1;

function publish(): void {
  const snapshot = [...items];
  for (const listener of listeners) listener(snapshot);
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  listener([...items]);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(id: number): void {
  items = items.filter((item) => item.id !== id);
  publish();
}

/** Push a toast; keep at most 3 on screen. */
export function pushToast(message: string, tone: ToastTone = "info", durationMs = 3200): number {
  const id = nextId;
  nextId += 1;
  items = [...items.slice(-2), { id, message, tone }];
  publish();
  if (durationMs > 0) {
    setTimeout(() => dismissToast(id), durationMs);
  }
  return id;
}

export const toast = {
  success: (message: string) => pushToast(message, "success"),
  info: (message: string) => pushToast(message, "info"),
  error: (message: string) => pushToast(message, "error", 5000),
};
