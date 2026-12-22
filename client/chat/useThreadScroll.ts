"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { Cheer, UserId } from "@/shared/types";

const NEAR_BOTTOM_PX = 48;

const rowOf = (list: HTMLElement, id: number) => list.querySelector<HTMLElement>(`[data-cheer-id="${id}"]`);

/**
 * Where the thread is scrolled. It opens at the first unread message or the end, follows new messages while
 * the end is in view and always shows what was just sent, but stays put while someone reads further up.
 */
export function useThreadScroll(items: Cheer[], meId: UserId, firstUnread: number | null) {
  const list = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const [readUpTo, setReadUpTo] = useState(() => items.at(-1)?.id ?? 0);
  const following = useRef(true);
  /** The newest message when the thread was last laid out; null before the first time. */
  const laidOut = useRef<number | null>(null);
  /** The message to keep still while older ones are added above it. */
  const anchor = useRef<{ id: number; offset: number } | null>(null);
  const last = items.at(-1);
  const newest = last?.id ?? 0;
  const lastIsMine = last?.fromUser === meId;

  const measure = useCallback(() => {
    const node = list.current;
    if (!node) return;
    const near = node.scrollHeight - node.scrollTop - node.clientHeight < NEAR_BOTTOM_PX;
    following.current = near;
    setAtEnd(near);
    if (near) setReadUpTo(newest);
  }, [newest]);

  useLayoutEffect(() => {
    function place(node: HTMLElement) {
      const unread = laidOut.current === null && firstUnread !== null ? rowOf(node, firstUnread) : null;
      const held = anchor.current && rowOf(node, anchor.current.id);
      if (unread) {
        node.scrollTop = unread.offsetTop - node.clientHeight * 0.2;
      } else if (held && anchor.current) {
        node.scrollTop = held.offsetTop - anchor.current.offset;
      } else if (following.current || (lastIsMine && newest !== laidOut.current)) {
        node.scrollTop = node.scrollHeight;
      }
      laidOut.current = newest;
      anchor.current = null;
    }

    const node = list.current;
    if (!node) return;
    // A sheet that is only now opening has no size yet; the next frame does.
    const ready = node.clientHeight > 0;
    if (ready) place(node);
    const frame = window.requestAnimationFrame(() => {
      if (!ready) place(node);
      measure();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [items, firstUnread, newest, lastIsMine, measure]);

  const unseen = atEnd ? [] : items.filter((item) => item.id > readUpTo);
  return {
    list,
    onScroll: measure,
    newCount: unseen.length,
    showNew() {
      if (list.current && unseen[0]) rowOf(list.current, unseen[0].id)?.scrollIntoView({ block: "start" });
      setReadUpTo(newest);
    },
    holdPlace() {
      const first = items[0];
      const row = list.current && first ? rowOf(list.current, first.id) : null;
      if (list.current && row)
        anchor.current = { id: first.id, offset: row.offsetTop - list.current.scrollTop };
    },
  };
}
