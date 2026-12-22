"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAbort } from "./api";

export const DATA_CHANGED_EVENT = "duo:data-changed";
const REFRESH_MS = 60_000;

/** Tells open planner pages that shared data changed in this tab. */
export function notifyDataChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}

/**
 * Keeps server data fresh: on mount, every visible minute, on tab return and
 * after local mutations. The newest request wins; older ones are aborted.
 * Failures keep the last data and set `stale`.
 */
export function useLiveResource<T>(initial: T, load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState(initial);
  const [stale, setStale] = useState(false);
  const loadRef = useRef(load);
  const current = useRef<AbortController | null>(null);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const refresh = useCallback(async (): Promise<boolean> => {
    current.current?.abort();
    const ac = new AbortController();
    current.current = ac;
    try {
      const next = await loadRef.current(ac.signal);
      if (current.current !== ac) return false;
      setData(next);
      setStale(false);
      return true;
    } catch (err) {
      if (isAbort(err) || current.current !== ac) return false;
      setStale(true);
      return false;
    }
  }, []);

  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onChanged = () => {
      void refresh();
    };
    const first = window.setTimeout(onChanged, 0);
    const tick = window.setInterval(whenVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", whenVisible);
    window.addEventListener(DATA_CHANGED_EVENT, onChanged);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", whenVisible);
      window.removeEventListener(DATA_CHANGED_EVENT, onChanged);
      current.current?.abort();
    };
  }, [refresh]);

  return { data, stale, refresh };
}

const dirtyDrafts = new Set<symbol>();

/** Marks an unsaved inline draft so date rollover waits instead of remounting the page. */
export function useDraftGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const token = Symbol("draft");
    dirtyDrafts.add(token);
    return () => {
      dirtyDrafts.delete(token);
    };
  }, [dirty]);
}

/** True while any inline draft is dirty or any sheet is open. */
export function hasOpenDrafts(): boolean {
  if (dirtyDrafts.size > 0) return true;
  if (typeof document === "undefined") return false;
  return document.querySelector("dialog[open]") !== null;
}
