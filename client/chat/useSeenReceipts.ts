"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/client/core/api";
import type { Cheer } from "@/shared/types";

/** How much of a message, or of the list when the message is taller, must be in view to count as seen. */
const ENOUGH = 0.6;

/**
 * Marks incoming messages seen once they are really in view. Each is tried once while the thread is on
 * screen; failures wait for `retry`. `arrived` lists the messages that were unread when they appeared.
 */
export function useSeenReceipts(
  list: React.RefObject<HTMLElement | null>,
  items: Cheer[],
  meId: string,
  onSeen: (id: number) => void,
) {
  const tried = useRef(new Set<number>());
  const [arrived, setArrived] = useState<number[]>([]);
  const [failed, setFailed] = useState<number[]>([]);

  const mark = useCallback(
    async (id: number) => {
      try {
        await api.markCheerSeen(id);
        onSeen(id);
        setFailed((current) => current.filter((other) => other !== id));
      } catch {
        setFailed((current) => (current.includes(id) ? current : [...current, id]));
      }
    },
    [onSeen],
  );

  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio, intersectionRect, rootBounds } of entries) {
          const fillsList = rootBounds !== null && intersectionRect.height >= rootBounds.height * ENOUGH;
          if (intersectionRatio < ENOUGH && !fillsList) continue;
          const id = Number((target as HTMLElement).dataset.cheerId);
          observer.unobserve(target);
          if (tried.current.has(id)) continue;
          tried.current.add(id);
          setArrived((current) => [...current, id]);
          void mark(id);
        }
      },
      { root, threshold: [0.2, 0.4, ENOUGH, 1] },
    );
    for (const item of items) {
      if (item.fromUser === meId || item.seen || tried.current.has(item.id)) continue;
      const node = root.querySelector(`[data-cheer-id="${item.id}"]`);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [list, items, meId, mark]);

  const retry = () => failed.forEach((id) => void mark(id));
  return { arrived, anyFailed: failed.length > 0, retry };
}
