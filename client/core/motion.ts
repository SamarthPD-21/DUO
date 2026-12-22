"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export const calm = {
  duration: { fast: 0.18, base: 0.28, slow: 0.45 },
  ease: [0.22, 1, 0.36, 1] as const,
  spring: { type: "spring" as const, stiffness: 320, damping: 24, mass: 0.8 },
  pop: { type: "spring" as const, stiffness: 420, damping: 18, mass: 0.6 },
  float: { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] as const },
};

function subscribe(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function getSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function getServerSnapshot() {
  return false;
}

export function useCalmMotion() {
  const reduced = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    reduced,
    fade: reduced ? { duration: 0.01 } : { duration: calm.duration.base, ease: calm.ease },
    pop: reduced ? { duration: 0.01 } : calm.pop,
    spring: reduced ? { duration: 0.01 } : calm.spring,
  };
}

export function calmTransition(reduced: boolean, kind: "pop" | "spring" | "fade" = "spring") {
  if (reduced) return { duration: 0.01 };
  if (kind === "pop") return calm.pop;
  if (kind === "fade") return { duration: calm.duration.base, ease: calm.ease };
  return calm.spring;
}

type HeartSpec = { id: number; x: number; size: number; drift: number; delay: number };

const BURSTS = {
  tick: [
    { x: -10, size: 11, drift: 10, delay: 0 },
    { x: 0, size: 13, drift: 18, delay: 0.04 },
    { x: 9, size: 10, drift: 12, delay: 0.08 },
    { x: -4, size: 9, drift: 24, delay: 0.02 },
  ],
  send: [
    { x: -8, size: 14, drift: 8, delay: 0 },
    { x: 6, size: 12, drift: 14, delay: 0.03 },
    { x: -2, size: 10, drift: 20, delay: 0.06 },
  ],
} as const;

let heartSeq = 0;

/** Floating hearts for one confirmed action. Nothing fires under reduced motion. */
export function useHeartBurst(kind: keyof typeof BURSTS) {
  const { reduced } = useCalmMotion();
  const [hearts, setHearts] = useState<HeartSpec[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const t of pending) window.clearTimeout(t);
    };
  }, []);

  const fire = useCallback(() => {
    if (reduced) return;
    heartSeq += 1;
    const base = heartSeq * 10;
    const batch = BURSTS[kind].map((h, i) => ({ ...h, id: base + i }));
    setHearts((prev) => [...prev, ...batch]);
    const t = window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id < base || h.id >= base + 10));
    }, 1000);
    timers.current.push(t);
  }, [kind, reduced]);

  return { hearts, fire };
}
