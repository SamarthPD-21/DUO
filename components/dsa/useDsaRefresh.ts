"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { api, ApiError } from "@/lib/client/api";
import { sparkBurst } from "@/lib/client/celebrate";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { haptic } from "@/lib/client/motion";
import { MEMBERS } from "@/lib/client/theme";
import { useToast } from "@/components/providers/ToastProvider";
import type { DsaOverview } from "@/lib/types";

const COOLDOWN_MS = 60_000;

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** The line shown when a refresh brings in new solves. */
export function solveMessage(gained: number, solvedToday: number, target: number): string {
  const left = target - solvedToday;
  const head = `+${plural(gained, "problem")}.`;
  if (left <= 0) return `${head} Target hit. Wall complete.`;
  return `${head} ${left} to go.`;
}

/**
 * Pulls fresh judge data for the caller. The button stays locked for a minute (the server says the same with 429).
 * New solves light the wall, throw sparks from it and say how many are left.
 */
export function useDsaRefresh(
  data: DsaOverview | null,
  setData: (next: DsaOverview) => void,
  wallRef: RefObject<HTMLElement | null>,
) {
  const { celebrate, showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  });

  useEffect(() => {
    if (lockedUntil === 0) return;
    const id = window.setTimeout(() => setLockedUntil(0), Math.max(0, lockedUntil - Date.now()));
    return () => window.clearTimeout(id);
  }, [lockedUntil]);

  const refresh = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const before = dataRef.current?.me.solvedToday ?? 0;
    try {
      const next = await api.refreshDsa();
      setData(next);
      setLockedUntil(Date.now() + COOLDOWN_MS);
      const gained = next.me.solvedToday - before;
      if (gained > 0) {
        const rect = wallRef.current?.getBoundingClientRect();
        if (rect) sparkBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, MEMBERS[next.me.userId].accent);
        haptic(next.me.solvedToday >= next.me.target ? "win" : "success");
        celebrate(solveMessage(gained, next.me.solvedToday, next.me.target));
      } else {
        showToast("Up to date. No new solves yet.", { tone: "status" });
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 429) {
        setLockedUntil(Date.now() + COOLDOWN_MS);
        setError("Just refreshed. The judges get a minute's rest.");
      } else {
        setError(`Couldn't reach the judges: ${errorMessage(caught)}`);
      }
    } finally {
      setBusy(false);
    }
  }, [busy, celebrate, setData, showToast, wallRef]);

  const clearError = useCallback(() => setError(null), []);
  return { refresh, busy, locked: lockedUntil > 0, error, clearError };
}
