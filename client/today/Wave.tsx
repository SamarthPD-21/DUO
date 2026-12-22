"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useCalmMotion } from "@/client/core/motion";
import { flagKey } from "@/client/timer/timerState";
import type { UserId } from "@/shared/types";
import { readFlag, writeFlag } from "./flags";

const HAND = [
  "M7 11V5.5a1.5 1.5 0 0 1 3 0V11",
  "M10 10.5V4.5a1.5 1.5 0 0 1 3 0V10.5",
  "M13 10.5V5.5a1.5 1.5 0 0 1 3 0v6",
  "M16 11.5V8a1.5 1.5 0 0 1 3 0v5.5c0 3-2.2 5.5-5.5 5.5h-1c-2 0-3.7-.9-4.8-2.4L5 13.5a1.6 1.6 0 0 1 2.6-1.8L9 13.6",
];

/** A short wave on each person's first visit of the day. Its place is kept, so nothing moves after it. */
export function Wave({ owner, today }: { owner: UserId; today: string }) {
  const { reduced } = useCalmMotion();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const key = flagKey(owner, `greet.${today}`);
    if (readFlag(key)) return;
    writeFlag(key);
    const on = window.setTimeout(() => setShow(true), 0);
    const off = window.setTimeout(() => setShow(false), 1400);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
    };
  }, [owner, today]);

  return (
    <span className="inline-flex h-6 w-6 items-center justify-center text-graphite" aria-hidden="true">
      {show ? (
        <motion.svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="origin-[70%_70%]"
          data-testid="first-hello"
          initial={false}
          animate={reduced ? { rotate: 0 } : { rotate: [0, 10, -10, 10, -10, 0] }}
          transition={reduced ? { duration: 0 } : { duration: 0.48, ease: "easeInOut" }}
        >
          {HAND.map((d) => (
            <path key={d} d={d} />
          ))}
        </motion.svg>
      ) : null}
    </span>
  );
}
