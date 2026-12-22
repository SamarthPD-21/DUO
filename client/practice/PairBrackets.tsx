"use client";

import { motion } from "motion/react";
import { calm } from "@/client/core/motion";

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const HEART =
  "M24 22c-4.2-2.8-6.2-5.2-6.2-7.6 0-1.9 1.4-3.2 3.1-3.2 1.3 0 2.4.8 3.1 2 " +
  ".7-1.2 1.8-2 3.1-2 1.7 0 3.1 1.3 3.1 3.2 0 2.4-2 4.8-6.2 7.6Z";

/**
 * Practice's drawing: a pair of code brackets around a slash. When both people have solved
 * today the bracket tips draw in and a small heart settles between them. `play` is the replay
 * key of a confirmed crossing; without one the drawing rests in its final state.
 */
export function PairBrackets({ joint, play, reduced }: { joint: boolean; play: number; reduced: boolean }) {
  const animate = play > 0 && joint && !reduced;
  const meet = animate ? { duration: 0.28, ease: calm.ease } : { duration: 0 };
  const shift = joint ? 5 : 0;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 48 32"
      data-pair={joint ? "joint" : "apart"}
      data-motion={animate ? "playing" : "still"}
      className="pointer-events-none h-8 w-12 shrink-0 text-ink"
    >
      <motion.g
        key={`l-${play}`}
        initial={animate ? { x: 0 } : false}
        animate={{ x: shift }}
        transition={meet}
      >
        <path d="M13 7 4 16l9 9" {...STROKE} className="text-[color:var(--color-samu,#206149)]" />
      </motion.g>
      <motion.g
        key={`r-${play}`}
        initial={animate ? { x: 0 } : false}
        animate={{ x: -shift }}
        transition={meet}
      >
        <path d="m35 7 9 9-9 9" {...STROKE} className="text-[color:var(--color-sansu,#963F30)]" />
      </motion.g>
      {joint ? (
        <motion.path
          key={`h-${play}`}
          d={HEART}
          fill="var(--color-rose,#D9787A)"
          style={{ transformOrigin: "24px 17px", transformBox: "view-box" }}
          initial={animate ? { scale: 0.3, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={animate ? { ...calm.spring, delay: 0.2 } : { duration: 0 }}
        />
      ) : (
        <path d="M27 9 21 23" {...STROKE} className="text-graphite" />
      )}
    </svg>
  );
}
