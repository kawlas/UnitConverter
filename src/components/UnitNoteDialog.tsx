import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { UnitNote } from "@/lib/unit-notes";

interface UnitNoteDialogProps {
  open: boolean;
  note: UnitNote | null;
  loading?: boolean;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}

export default function UnitNoteDialog({ open, note, loading = false, onClose, returnFocusTo }: UnitNoteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocusRef.current = returnFocusTo ?? (document.activeElement as HTMLElement | null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      const target = returnFocusRef.current;
      if (target) requestAnimationFrame(() => target.focus());
    }
  }, [open, returnFocusTo]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("button, [href], input, select, textarea")).filter((el) => el.getBoundingClientRect().width > 0);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey ? active === first || !dialog.contains(active) : active === last || !dialog.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-labelledby="unit-note-title"
      className="m-0 h-auto max-h-[85vh] w-[min(92vw,32rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/50"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">Unit</p>
            <h2 id="unit-note-title" className="mt-1 text-2xl font-semibold tracking-tight">{note?.label ?? "Unit"}</h2>
            <p className="mt-1 font-mono text-sm text-slate-600">{note?.symbol ?? ""}</p>
          </div>
          {(open || note || loading) && (
            <button
              type="button"
              onClick={onClose}
              autoFocus
              className="min-h-11 shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Close
            </button>
          )}
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-700" aria-busy={loading}>
          {loading ? "Loading unit note…" : note?.meaning}
        </p>
        {!loading && note && (
          <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">{note.example}</p>
        )}
      </div>
    </dialog>
  );
}