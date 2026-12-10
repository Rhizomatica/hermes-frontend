interface ErrorBannerProps {
  message: string;
}

/** System error strip — semantic red only, never decorative. */
export default function ErrorBanner({ message }: ErrorBannerProps) {
  return (
    <div className="shrink-0 border-y border-error/25 bg-error-soft px-4 py-2 text-center text-sm text-error">
      {message}
    </div>
  );
}
