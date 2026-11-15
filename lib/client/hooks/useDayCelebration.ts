"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { confetti } from "@/lib/client/celebrate";
import { haptic } from "@/lib/client/motion";
import { useToast } from "@/components/providers/ToastProvider";

function wonKey(userId: string, date: string) {
  return `duo:day-won:${userId}:${date}`;
}

function alreadyCelebrated(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function remember(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Private mode: the celebration may repeat after a reload, which is harmless.
  }
}

function progressMessage(done: number, total: number): string {
  const left = total - done;
  if (done * 2 >= total && (done - 1) * 2 < total) return `Halfway there. ${left} to go.`;
  if (left === 1) return "One brick left. Finish the wall.";
  return `Brick laid. ${left} to go.`;
}

/**
 * Turns finished items into feedback: a short message for each one and a full celebration the
 * first time the whole day is done.
 *
 * It reacts only to `confirmed`, a counter the panels bump after the server has accepted a tick.
 * Loading data, switching dates, optimistic flips and undo restores never trigger anything.
 * The visible progress text already announces the new count, so the toast stays silent for
 * screen readers.
 */
export function useDayCelebration({
  userId,
  date,
  done,
  total,
  confirmed,
}: {
  userId: string;
  date: string;
  done: number;
  total: number;
  confirmed: number;
}) {
  const { celebrate } = useToast();
  const handled = useRef(confirmed);
  const [wonAt, setWonAt] = useState<number | null>(null);

  useEffect(() => {
    if (confirmed === handled.current) return;
    handled.current = confirmed;
    if (total === 0 || done === 0) return;

    if (done >= total) {
      const key = wonKey(userId, date);
      if (alreadyCelebrated(key)) {
        celebrate("Wall finished again. Still counts.", { silent: true });
        return;
      }
      remember(key);
      haptic("win");
      confetti();
      // Show the overlay on the next frame, after the brick has started to land.
      window.requestAnimationFrame(() => setWonAt(Date.now()));
      return;
    }
    celebrate(progressMessage(done, total), { silent: true });
  }, [confirmed, done, total, userId, date, celebrate]);

  const dismissWin = useCallback(() => setWonAt(null), []);
  return { wonAt, dismissWin };
}
