"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Cheer } from "@/shared/types";
import { api, isAbort } from "@/client/core/api";

const REFRESH_MS = 4_000;

function byIdAsc(a: Cheer, b: Cheer) {
  return a.id - b.id;
}

function merge(previous: Cheer[], incoming: Cheer[]): Cheer[] {
  if (incoming.length === 0) return previous;
  const map = new Map(previous.map((item) => [item.id, item]));
  let changed = previous.length === 0;
  for (const item of incoming) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      changed = true;
      continue;
    }
    // Preserve a confirmed seen over a stale false.
    const next = existing.seen ? { ...item, seen: true } : item;
    if (
      next.seen !== existing.seen ||
      next.message !== existing.message ||
      next.createdAt !== existing.createdAt
    ) {
      map.set(item.id, next);
      changed = true;
    }
  }
  if (!changed) return previous;
  return [...map.values()].sort(byIdAsc);
}

function newestId(items: Cheer[]) {
  return items.length > 0 ? items[items.length - 1].id : null;
}

export function useConversation(open: boolean, ownerId: string) {
  const [cheers, setCheers] = useState<Cheer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [nextBefore, setNextBefore] = useState<number | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const lastHead = useRef<number | null>(null);
  const ownerRef = useRef(ownerId);

  useEffect(() => {
    if (ownerRef.current === ownerId) return;
    ownerRef.current = ownerId;
    setCheers([]);
    setLoaded(false);
    setNextBefore(undefined);
    setLoadingMore(false);
    setLoadError(null);
    lastHead.current = null;
  }, [ownerId]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let pending = false;
    let first = true;

    async function refresh() {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        let before: number | undefined = undefined;
        const pages: Cheer[][] = [];
        let cursor: number | null = null;
        let reachedOverlap = false;
        let loops = 0;
        const priorHead = lastHead.current;
        while (loops < 20) {
          loops++;
          const page = await api.cheers(before, controller.signal);
          if (controller.signal.aborted) return;
          pages.push(page.items);
          cursor = page.next;
          const ids = page.items.map((item) => item.id);
          if (priorHead === null || ids.includes(priorHead) || cursor == null) {
            reachedOverlap = ids.includes(priorHead ?? -1) || priorHead === null || cursor == null;
            break;
          }
          // New head missed prior fetched head after long absence: keep walking back.
          before = cursor ?? undefined;
        }
        if (controller.signal.aborted) return;
        const incoming = pages.flat();
        setCheers((previous) => {
          const next = merge(previous, incoming);
          const head = newestId(next);
          if (head !== null) lastHead.current = head;
          return next;
        });
        if (first) {
          setNextBefore((previous) => (previous === undefined ? cursor : previous));
          first = false;
        }
        setLoaded(true);
        setLoadError(null);
        if (!reachedOverlap) {
          // keep cursor as-is; we merged what we saw
        }
      } catch (error) {
        if (!isAbort(error)) setLoadError("Couldn’t load messages. Reconnecting…");
      } finally {
        pending = false;
      }
    }

    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [open, retryCount]);

  const markLocal = useCallback((id: number) => {
    setCheers((previous) => {
      let changed = false;
      const next = previous.map((item) => {
        if (item.id !== id || item.seen) return item;
        changed = true;
        return { ...item, seen: true };
      });
      return changed ? next : previous;
    });
  }, []);

  async function send(text: string) {
    const cheer = await api.sendCheer(text);
    setCheers((previous) => merge(previous, [cheer]));
    lastHead.current = Math.max(lastHead.current ?? 0, cheer.id);
    return cheer;
  }

  async function loadMore() {
    if (nextBefore == null || loadingMore) return;
    setLoadingMore(true);
    setLoadError(null);
    try {
      const page = await api.cheers(nextBefore);
      setCheers((previous) => merge(previous, page.items));
      setNextBefore(page.next);
    } catch (error) {
      if (!isAbort(error)) setLoadError("Couldn’t load older messages.");
    } finally {
      setLoadingMore(false);
    }
  }

  return {
    cheers,
    loaded,
    hasOlder: nextBefore != null,
    loadingMore,
    loadError,
    loadMore,
    markLocal,
    send,
    retryLoad: () => setRetryCount((count) => count + 1),
  };
}
