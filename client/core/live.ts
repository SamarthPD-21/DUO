"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAbort } from "./api";

const DATA_CHANGED = "duo:data-changed";
const EVERY_MINUTE = 60_000;

/** Tells everything on screen that data changed in this tab. */
export function notifyDataChanged() {
  window.dispatchEvent(new Event(DATA_CHANGED));
}

/**
 * Runs `refresh` now, at an interval while the page is visible, when the tab is returned to and after
 * data changes in this tab. It runs again at once when `refresh` itself changes.
 */
export function usePolling(refresh: () => void, every = EVERY_MINUTE, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const whenVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const first = window.setTimeout(refresh, 0);
    const interval = window.setInterval(whenVisible, every);
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener(DATA_CHANGED, refresh);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", whenVisible);
      window.removeEventListener(DATA_CHANGED, refresh);
    };
  }, [refresh, every, enabled]);
}

/**
 * Server data that stays fresh. The newest request wins and older ones are cancelled. A failed refresh
 * keeps the last data and sets `stale`. Wrap `load` in useCallback: a new one loads straight away.
 */
export function useLive<T>(
  initial: T,
  load: (signal: AbortSignal) => Promise<T>,
  { every, enabled }: { every?: number; enabled?: boolean } = {},
) {
  const [data, setData] = useState(initial);
  const [stale, setStale] = useState(false);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const mine = new AbortController();
    request.current = mine;
    try {
      const next = await load(mine.signal);
      if (request.current !== mine) return;
      setData(next);
      setStale(false);
    } catch (error) {
      if (request.current === mine && !isAbort(error)) setStale(true);
    }
  }, [load]);

  /** Shows data already known to be newer, dropping any answer still on its way. */
  const replace = useCallback((next: T | ((current: T) => T)) => {
    request.current?.abort();
    request.current = null;
    setData(next);
  }, []);

  usePolling(refresh, every, enabled);
  useEffect(() => () => request.current?.abort(), []);
  return { data, stale, refresh, replace };
}
