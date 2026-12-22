"use client";

import { useCallback, useEffect, useState } from "react";
import type { PracticeHistory } from "@/shared/types";
import { api, isAbort } from "@/client/core/api";

type Loaded = { scope: string; data: PracticeHistory | null; error: boolean };

/**
 * Reads the 28-day history only while History is open. It reads again when `version` (the
 * counts on the page) changes, and drops a response that belongs to another account or day:
 * the previous read is aborted, and a stored result for another `scope` is never shown.
 */
export function useHistory(open: boolean, scope: string, version: string) {
  const [loaded, setLoaded] = useState<Loaded>({ scope, data: null, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    const ac = new AbortController();
    api.practiceHistory(ac.signal).then(
      (data) => {
        if (!ac.signal.aborted) setLoaded({ scope, data, error: false });
      },
      (e: unknown) => {
        if (isAbort(e) || ac.signal.aborted) return;
        setLoaded((prev) => ({ scope, data: prev.scope === scope ? prev.data : null, error: true }));
      },
    );
    return () => ac.abort();
  }, [open, scope, version, attempt]);

  const retry = useCallback(() => {
    setLoaded((prev) => ({ ...prev, error: false }));
    setAttempt((n) => n + 1);
  }, []);

  const current = loaded.scope === scope ? loaded : { scope, data: null, error: false };
  return { data: current.data, error: current.error, retry };
}
