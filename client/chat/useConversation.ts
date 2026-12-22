"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, isAbort } from "@/client/core/api";
import { usePolling } from "@/client/core/live";
import type { Cheer } from "@/shared/types";

const EVERY_MS = 4_000;
/** The most pages read in one go when catching up after a long absence. */
const MAX_PAGES = 20;

/** Adds messages by id, oldest first. A message once seen stays seen, even if an older answer says otherwise. */
function merge(current: Cheer[], incoming: Cheer[]): Cheer[] {
  const byId = new Map(current.map((item) => [item.id, item]));
  let changed = false;
  for (const item of incoming) {
    const known = byId.get(item.id);
    if (known && (known.seen || !item.seen)) continue;
    byId.set(item.id, item);
    changed = true;
  }
  return changed ? [...byId.values()].sort((a, b) => a.id - b.id) : current;
}

/** The conversation between the two, kept up to date while `active`. */
export function useConversation(active: boolean) {
  const [items, setItems] = useState<Cheer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [olderCursor, setOlderCursor] = useState<number | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const newest = useRef<number | null>(null);
  const reading = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (reading.current) return;
    const mine = new AbortController();
    reading.current = mine;
    const known = newest.current;
    try {
      const found: Cheer[] = [];
      let cursor: number | null = null;
      // Keep reading back until the new messages meet the ones already here.
      for (let page = 0; page < MAX_PAGES; page++) {
        const answer = await api.cheers(cursor ?? undefined, mine.signal);
        found.push(...answer.items);
        cursor = answer.next;
        if (known === null || cursor === null || found.some((item) => item.id <= known)) break;
      }
      newest.current = Math.max(known ?? 0, ...found.map((item) => item.id));
      if (known === null) setOlderCursor(cursor);
      setItems((current) => merge(current, found));
      setLoaded(true);
      setError(null);
    } catch (failure) {
      if (!isAbort(failure)) setError("Couldn’t load messages. Reconnecting…");
    } finally {
      if (reading.current === mine) reading.current = null;
    }
  }, []);
  usePolling(refresh, EVERY_MS, active);

  // Closing drops a read that is still waiting, so it cannot hold up the next opening.
  useEffect(() => {
    if (!active) return;
    return () => {
      reading.current?.abort();
      reading.current = null;
    };
  }, [active]);

  const markSeen = useCallback((id: number) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, seen: true } : item)));
  }, []);

  async function send(text: string) {
    const sent = await api.sendCheer(text);
    setItems((current) => merge(current, [sent]));
  }

  async function loadOlder() {
    if (olderCursor === null || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await api.cheers(olderCursor);
      setItems((current) => merge(current, page.items));
      setOlderCursor(page.next);
      setError(null);
    } catch (failure) {
      if (!isAbort(failure)) setError("Couldn’t load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  }

  return {
    items,
    loaded,
    error,
    refresh,
    markSeen,
    send,
    hasOlder: olderCursor !== null,
    loadingOlder,
    loadOlder,
  };
}

export type Conversation = ReturnType<typeof useConversation>;
