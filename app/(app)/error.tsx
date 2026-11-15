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
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center text-center">
      <span aria-hidden="true" className="grid grid-cols-2 gap-1 opacity-80">
        <span className="h-4 w-7 rounded-[4px] bg-samu" />
        <span className="h-4 w-7 translate-y-1 rotate-12 rounded-[4px] bg-sansu" />
        <span className="col-span-2 h-4 rounded-[4px] bg-chalk/80" />
      </span>
      <h1 className="mt-5 font-display text-2xl font-bold text-chalk">
        A brick slipped.
      </h1>
      <p className="mt-2 text-sm text-muted">
        This screen failed to load. Your data is safe. Try again, or head back to
        Today.
      </p>
      {error.digest ? (
        <p className="mt-2 text-xs text-faint">Reference: {error.digest}</p>
      ) : null}
      <button type="button" className="btn-primary mt-5" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
