import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

interface SheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Extra classes for the scrollable body. */
  bodyClassName?: string;
}

/**
 * Mobile bottom sheet: full-width on phones, capped at max-w-md, scrollable body
 * with a sticky header/footer so primary actions stay reachable.
 */
export default function Sheet({ open, title, subtitle, onClose, children, footer, bodyClassName }: SheetProps) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border-t border-border-subtle bg-surface-raised">
        <header className="flex items-start gap-3 border-b border-border-subtle px-4 pb-3 pt-4">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-text-muted"
            aria-label="Close sheet"
          >
            <X size={20} />
          </button>
        </header>

        <div className={`flex-1 overflow-y-auto overscroll-contain px-4 py-4 ${bodyClassName ?? ""}`}>{children}</div>

        {footer && <footer className="border-t border-border-subtle px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</footer>}
      </div>
    </div>
  );
}
