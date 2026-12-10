import { Loader2 } from "lucide-react";

interface LoadingSpinnerProps {
  className?: string;
  size?: number;
  label?: string;
}

/**
 * Full-page loading state: a central beacon with concentric HF signal waves.
 *
 * The wave geometry lives in `@hermes/tailwind-config/theme.css` so the
 * animation stays CSS-only and works offline. When the user prefers reduced
 * motion, the waves settle into a static signal glyph.
 *
 * The beacon carries the brand colour; the label stays neutral so the loader
 * reads as system information rather than an action.
 *
 * @example
 * <LoadingSpinner label={t('loading')} />
 */
export default function LoadingSpinner({
  className = "",
  size = 64,
  label = "Loading…",
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 bg-transparent${className ? ` ${className}` : ""}`}
    >
      <span
        aria-hidden="true"
        className="hermes-signal-loader relative inline-flex shrink-0 items-center justify-center text-brand"
        style={{ width: size, height: size }}
      >
        <span className="hermes-signal-loader__sweep" />
        <span className="hermes-signal-loader__ring" />
        <span className="hermes-signal-loader__ring" />
        <span className="hermes-signal-loader__ring" />
        <span className="hermes-signal-loader__core" />
      </span>
      <span className="animate-pulse text-lg font-medium uppercase tracking-[0.18em] text-muted-foreground motion-reduce:animate-none">
        {label}
      </span>
    </div>
  );
}

/**
 * Small, label-less spinner for inline use inside buttons and rows.
 *
 * Unlike {@link LoadingSpinner}, it keeps the surrounding text and uses the
 * current text color, so it blends into any button variant.
 *
 * @example
 * <button disabled={pending}>
 *   {pending && <InlineSpinner label={t('saving')} />}
 *   {t('save')}
 * </button>
 */
export function InlineSpinner({
  className = "",
  size = 16,
  label = "Loading…",
}: LoadingSpinnerProps) {
  return (
    <Loader2
      role="status"
      aria-label={label}
      className={`shrink-0 animate-spin text-current${className ? ` ${className}` : ""}`}
      style={{ width: size, height: size }}
    />
  );
}
