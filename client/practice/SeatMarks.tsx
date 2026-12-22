"use client";

import { motion } from "motion/react";
import { calm } from "@/client/core/motion";

const SAMU = "inline-block h-2.5 w-2.5 rounded-[2px] bg-[color:var(--color-samu,#206149)]";
const SANSU = "inline-block h-2.5 w-2.5 rounded-full bg-[color:var(--color-sansu,#963F30)]";

/**
 * Two seat marks, Samu's square and Sansu's round, side by side. On a confirmed second join
 * (`play` is the replay key) they slide 6px together over 280ms; otherwise they simply rest.
 */
export function SeatMarks({ play, reduced }: { play: number; reduced: boolean }) {
  const animate = play > 0 && !reduced;
  const ease = { duration: 0.28, ease: calm.ease };
  return (
    <span
      aria-hidden="true"
      data-seats={animate ? "moving" : "still"}
      className="pointer-events-none inline-flex shrink-0 items-center gap-1"
    >
      <motion.span
        key={`a-${play}`}
        className={SAMU}
        initial={animate ? { x: -3 } : false}
        animate={{ x: 0 }}
        transition={ease}
      />
      <motion.span
        key={`b-${play}`}
        className={SANSU}
        initial={animate ? { x: 3 } : false}
        animate={{ x: 0 }}
        transition={ease}
      />
    </span>
  );
}
