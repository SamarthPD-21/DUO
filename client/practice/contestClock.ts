"use client";

import { useCallback, useSyncExternalStore } from "react";

const MINUTE = 60000;

/**
 * The current minute on the corrected clock (device time plus the server's skew), as a minute
 * number. It changes on each minute boundary and when the page is shown again after a pause,
 * and is null while rendering on the server so the first paint never disagrees with the device.
 */
export function useCorrectedMinute(skew: number): number | null {
  const subscribe = useCallback(
    (changed: () => void) => {
      let timer = 0;
      const schedule = () => {
        const wait = MINUTE - ((Date.now() + skew) % MINUTE) + 20;
        timer = window.setTimeout(() => {
          changed();
          schedule();
        }, wait);
      };
      const resume = () => {
        if (document.visibilityState !== "visible") return;
        window.clearTimeout(timer);
        changed();
        schedule();
      };
      schedule();
      document.addEventListener("visibilitychange", resume);
      window.addEventListener("pageshow", resume);
      return () => {
        window.clearTimeout(timer);
        document.removeEventListener("visibilitychange", resume);
        window.removeEventListener("pageshow", resume);
      };
    },
    [skew],
  );
  const snapshot = useCallback(() => Math.floor((Date.now() + skew) / MINUTE), [skew]);
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/** Whole minutes from the start of `minute` until `startsAt`; zero or less once it has begun. */
export function minutesUntil(startsAt: number, minute: number): number {
  return Math.floor((startsAt - minute * MINUTE) / MINUTE);
}

/** “in 2d 3h”, “in 10h 40m”, “in 5 min”, “starting now”. */
export function formatCountdown(minutes: number): string {
  if (minutes < 1) return "starting now";
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (d > 0) return h > 0 ? `in ${d}d ${h}h` : `in ${d}d`;
  if (h > 0) return m > 0 ? `in ${h}h ${m}m` : `in ${h}h`;
  return `in ${m} min`;
}

export function formatDuration(durationS: number): string {
  const totalMin = Math.max(0, Math.round(durationS / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0 && m === 0) return `${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/** True once the corrected clock has reached the contest's start minute. */
export function hasStarted(startsAt: number, minute: number | null): boolean {
  return minute !== null && startsAt <= minute * MINUTE;
}
