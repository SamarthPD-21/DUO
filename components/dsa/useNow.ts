"use client";

import { useEffect, useState } from "react";

/** The current time, refreshed every `everyMs`, so countdowns and "N min ago" labels stay live. */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}
