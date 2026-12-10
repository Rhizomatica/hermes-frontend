"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface PasswordDialogProps {
  open: boolean;
  title: string;
  submitLabel: string;
  cancelLabel: string;
  error?: string;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

export default function PasswordDialog({
  open,
  title,
  submitLabel,
  cancelLabel,
  error,
  onSubmit,
  onCancel,
}: PasswordDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setPassword("");
      setVisible(false);
      dialog.showModal();
      setTimeout(() => inputRef.current?.focus(), 50);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password) onSubmit(password);
  }

  return (
    <dialog
      ref={ref}
      onCancel={onCancel}
      className="w-80 max-w-[90vw] rounded-xl border border-border bg-card p-6 text-foreground shadow-lg backdrop:bg-overlay backdrop:backdrop-blur-sm"
    >
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      <form onSubmit={handleSubmit}>
        <div className="mb-2 flex items-center gap-2">
          <input
            ref={inputRef}
            type={visible ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`flex-1 rounded-lg border bg-elevated px-3 py-2 text-sm text-foreground outline-none transition-colors focus:ring-2 ${
              error
                ? "border-error ring-2 ring-error focus:ring-error"
                : "border-input focus:ring-ring"
            }`}
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="shrink-0 rounded-lg p-1 text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
            tabIndex={-1}
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {error && (
          <p className="mb-3 -mt-1 text-xs text-error">{error}</p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg bg-elevated px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-border"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={!password}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
