import { Loader2 } from "lucide-react";
import Sheet from "./Sheet";

interface ConfirmSheetProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmSheetProps) {
  return (
    <Sheet
      open={open}
      title={title}
      onClose={onCancel}
      bodyClassName="py-5"
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="min-h-12 flex-1 rounded-xl bg-surface-muted text-sm font-semibold text-text-muted">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60 ${
              destructive ? "bg-red-500 text-white" : "bg-accent text-surface"
            }`}
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      }
    >
      <p className="text-sm text-text-muted">{message}</p>
    </Sheet>
  );
}
