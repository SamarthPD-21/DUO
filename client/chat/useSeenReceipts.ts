"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Cheer } from "@/shared/types";
import { api } from "@/client/core/api";

type Visible = { ratio: number; top: number; bottom: number };

/**
 * Marks incoming unread messages seen only once they are actually displayed
 * while the sheet is open. Each message is tried once per opening; failures
 * wait for an explicit retry or the next opening. Closing stops all work.
 * `popped` lists the incoming messages that arrived unread in this opening.
 */
export function useCheerReceipts({
  open,
  meId,
  cheers,
  onSeen,
}: {
  open: boolean;
  meId: string;
  cheers: Cheer[];
  onSeen: (id: number) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const session = useRef(0);
  const attempted = useRef<Set<number>>(new Set());
  const visible = useRef<Map<number, Visible>>(new Map());
  const onSeenRef = useRef(onSeen);
  const [popped, setPopped] = useState<number[]>([]);
  const [failed, setFailed] = useState<number[]>([]);

  useEffect(() => {
    onSeenRef.current = onSeen;
  }, [onSeen]);

  useEffect(() => {
    if (!open) return;
    session.current += 1;
    attempted.current = new Set();
    visible.current = new Map();
    const reset = window.setTimeout(() => {
      setFailed([]);
      setPopped([]);
    }, 0);
    return () => {
      window.clearTimeout(reset);
      session.current += 1;
      visible.current = new Map();
    };
  }, [open]);

  const mark = useCallback(async (id: number) => {
    const mine = session.current;
    try {
      await api.markCheerSeen(id);
      if (session.current !== mine) return;
      onSeenRef.current(id);
      setFailed((prev) => prev.filter((x) => x !== id));
    } catch {
      if (session.current !== mine) return;
      setFailed((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  }, []);

  const consider = useCallback(
    (id: number) => {
      if (!open || session.current < 1) return;
      if (attempted.current.has(id)) return;
      const entry = visible.current.get(id);
      const root = listRef.current;
      if (!entry || !root) return;
      const rootRect = root.getBoundingClientRect();
      const overlap = Math.max(
        0,
        Math.min(entry.bottom, rootRect.bottom) - Math.max(entry.top, rootRect.top),
      );
      const minHeight = Math.min(entry.bottom - entry.top, rootRect.height);
      const enough = entry.ratio >= 0.6 && minHeight > 0 && overlap >= minHeight * 0.6;
      if (!enough) return;
      attempted.current.add(id);
      setPopped((prev) => (prev.includes(id) ? prev : [...prev, id]));
      void mark(id);
    },
    [mark, open],
  );

  useEffect(() => {
    const root = listRef.current;
    if (!open || !root) return;

    const checkVisibleIds = () => {
      for (const [id] of visible.current) consider(id);
    };

    if (typeof IntersectionObserver === "undefined") {
      const onScroll = () => {
        const rootRect = root.getBoundingClientRect();
        for (const c of cheers) {
          if (c.fromUser === meId || c.seen || attempted.current.has(c.id)) continue;
          const node = root.querySelector<HTMLElement>(`[data-cheer-id="${c.id}"]`);
          if (!node) continue;
          const rect = node.getBoundingClientRect();
          const overlap = Math.max(
            0,
            Math.min(rect.bottom, rootRect.bottom) - Math.max(rect.top, rootRect.top),
          );
          const minHeight = Math.min(rect.height, rootRect.height);
          const ratio = rect.height > 0 ? overlap / rect.height : 0;
          visible.current.set(c.id, { ratio, top: rect.top, bottom: rect.bottom });
          if (minHeight > 0 && ratio >= 0.6 && overlap >= minHeight * 0.6) consider(c.id);
        }
      };
      root.addEventListener("scroll", onScroll);
      window.addEventListener("resize", onScroll);
      onScroll();
      return () => {
        root.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = Number((entry.target as HTMLElement).dataset.cheerId);
          if (!id) continue;
          if (!entry.isIntersecting) {
            visible.current.delete(id);
            continue;
          }
          visible.current.set(id, {
            ratio: entry.intersectionRatio,
            top: entry.boundingClientRect.top,
            bottom: entry.boundingClientRect.bottom,
          });
          consider(id);
        }
      },
      { root, threshold: [0, 0.6, 1] },
    );

    for (const c of cheers) {
      if (c.fromUser === meId || c.seen || attempted.current.has(c.id)) continue;
      const node = root.querySelector<HTMLElement>(`[data-cheer-id="${c.id}"]`);
      if (node) observer.observe(node);
    }

    const onResize = () => checkVisibleIds();
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkVisibleIds();
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [open, cheers, meId, consider]);

  const retry = useCallback(() => {
    for (const id of failed) void mark(id);
  }, [failed, mark]);

  return { listRef, popped, failed, retry };
}
