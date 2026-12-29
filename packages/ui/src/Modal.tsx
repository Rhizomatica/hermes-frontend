"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type ModalSize = "md" | "lg";

const SIZE_CLASS: Record<ModalSize, string> = {
  md: "max-w-lg",
  lg: "max-w-2xl",
};

interface ModalProps {
  /** Whether the modal is open. The parent owns this state. */
  open: boolean;
  /** Heading text; also the accessible name via `aria-labelledby`. */
  title: string;
  /** Accessible name for the close button. Defaults to "Close". */
  closeLabel?: string;
  /** Width variant; `lg` is for dense, multi-column content. */
  size?: ModalSize;
  /** Optional helper text under the title. */
  description?: ReactNode;
  children: ReactNode;
  /** Close callback (close button, Escape, or a click on the backdrop). */
  onClose: () => void;
}

/**
 * Modal — a shared, accessible dialog built on the native `<dialog>` element.
 *
 * The parent owns `open`; this component syncs it to `showModal()`/`close()`.
 * Escape, the close button and a click on the backdrop all call `onClose`.
 * The body scrolls on its own so tall content never pushes the title or the
 * close button off-screen. Use `size="lg"` for wider, multi-column content.
 *
 * @example
 * <Modal open={open} title="Rig controls" onClose={() => setOpen(false)}>
 *   <p>Controls go here.</p>
 * </Modal>
 */
export default function Modal({
  open,
  title,
  closeLabel = "Close",
  size = "md",
  description,
  children,
  onClose,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the backdrop targets the <dialog> itself; a click on the
        // panel lands on a descendant. Only the former closes.
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
      className={`m-auto w-[calc(100vw-2rem)] ${SIZE_CLASS[size]} rounded-xl border border-border bg-card p-0 text-foreground shadow-lg backdrop:bg-overlay backdrop:backdrop-blur-sm`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <h2 id={titleId} className="text-base font-semibold leading-tight">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {description ? (
        <div className="px-5 pt-4 text-sm text-muted-foreground">{description}</div>
      ) : null}
      <div className="max-h-[calc(100dvh-8rem)] overflow-y-auto px-5 py-4">{children}</div>
    </dialog>
  );
}
