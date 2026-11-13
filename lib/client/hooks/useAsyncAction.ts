"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "./useApi";

export interface AsyncAction {
  run: (action: () => Promise<void>) => Promise<void>;
  pending: boolean;
  error: string | null;
  reset: () => void;
}

/** One pending/error model instead of the same try/finally in every handler. */
export function useAsyncAction(): AsyncAction {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (action: () => Promise<void>) => {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }, []);

  const reset = useCallback(() => setError(null), []);

  return { run, pending, error, reset };
}
