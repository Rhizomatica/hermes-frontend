"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { InlineSpinner } from "./LoadingSpinner";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  /** Disables both actions and shows a spinner while the action runs. */
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        if (pending) {
          event.preventDefault();
          return;
        }
        onCancel();
      }}
      className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-foreground shadow-lg backdrop:bg-overlay backdrop:backdrop-blur-sm"
    >
      <h2 className="mb-3 text-lg font-bold leading-tight">{title}</h2>
      {message ? (
        <div className="mb-6 text-sm leading-relaxed text-muted-foreground">
          {message}
        </div>
      ) : null}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="min-h-[44px] rounded-lg bg-elevated px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-border disabled:cursor-not-allowed disabled:opacity-40"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          aria-busy={pending || undefined}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending && <InlineSpinner label={confirmLabel} />}
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
