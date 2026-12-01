import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { dismissToast, subscribeToasts, type ToastItem } from "../lib/toast";

const TONE_STYLES: Record<ToastItem["tone"], { wrap: string; icon: typeof Info }> = {
  success: { wrap: "border-accent/40 bg-accent/15 text-accent", icon: CheckCircle2 },
  error: { wrap: "border-red-500/40 bg-red-500/15 text-red-400", icon: AlertCircle },
  info: { wrap: "border-border-subtle bg-surface-raised text-text-primary", icon: Info },
};

/** Global toast stack. Sits at the top so it never fights the nav or rest bar. */
export default function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => subscribeToasts(setItems), []);

  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto flex w-full max-w-md flex-col gap-2 px-4 pt-safe" role="status" aria-live="polite">
      <div className="mt-2 flex flex-col gap-2">
        {items.map((item) => {
          const style = TONE_STYLES[item.tone];
          const Icon = style.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => dismissToast(item.id)}
              className={`pointer-events-auto flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs shadow-lg backdrop-blur ${style.wrap}`}
            >
              <Icon size={15} className="shrink-0" />
              <span className="min-w-0 flex-1 break-words">{item.message}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
