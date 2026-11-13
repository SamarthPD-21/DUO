"use client";

import { useEffect } from "react";

export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="animate-fade-up mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center text-center">
      <span className="text-4xl" aria-hidden="true">
        🧱
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold text-white">
        A brick slipped.
      </h1>
      <p className="mt-2 text-sm text-muted">
        This screen failed to load. Your data is safe — try again, or head back to
        Today.
      </p>
      {error.digest ? (
        <p className="mt-2 text-2xs text-faint">Reference: {error.digest}</p>
      ) : null}
      <button type="button" className="btn-primary mt-5" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
