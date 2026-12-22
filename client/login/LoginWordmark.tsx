"use client";

import { motion } from "motion/react";
import { useCalmMotion } from "@/client/core/motion";

const STROKE = {
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
};

/** Two books leaning in until their tops touch, drawn in the logo's two inks. */
function LeaningBooks() {
  return (
    <svg aria-hidden="true" focusable="false" width="48" height="48" viewBox="0 0 48 48" className="block">
      <path d="M8 42 19 9l6 2-11 33z" stroke="#206149" {...STROKE} />
      <path d="M11.5 32.5l6 2M15 22l6 2" stroke="#206149" {...STROKE} />
      <path d="M40 42 29 9l-6 2 11 33z" stroke="#963F30" {...STROKE} />
      <path d="M36.5 32.5l-6 2M33 22l-6 2" stroke="#963F30" {...STROKE} />
      <path d="M4 44h40" stroke="#232C28" {...STROKE} />
    </svg>
  );
}

/** The wordmark's heart beats once on arrival (1 → 1.12 → 1 over 360ms), and rests under reduced motion. */
function KissHeart({ reduced }: { reduced: boolean }) {
  const cls = "ml-1.5 inline-block origin-center text-[0.75rem] text-rose pointer-events-none";
  if (reduced)
    return (
      <span aria-hidden="true" className={cls}>
        ♥
      </span>
    );
  return (
    <motion.span
      aria-hidden="true"
      className={cls}
      initial={{ scale: 1 }}
      animate={{ scale: [1, 1.12, 1] }}
      transition={{ duration: 0.36, ease: "easeInOut", times: [0, 0.4, 1] }}
    >
      ♥
    </motion.span>
  );
}

export function LoginWordmark() {
  const { reduced } = useCalmMotion();
  return (
    <div className="mb-6">
      <p className="text-[1.75rem] leading-[2.125rem] font-semibold tracking-tight text-ink">
        DUO
        <KissHeart reduced={reduced} />
      </p>
      <svg aria-hidden="true" width="72" height="10" viewBox="0 0 72 10" className="mt-2 block">
        <line x1="0" y1="2" x2="44" y2="2" stroke="#232C28" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="0" y1="8" x2="62" y2="8" stroke="#963F30" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <div className="mt-6">
        <LeaningBooks />
      </div>
      <p className="mt-3 text-[1.0625rem] leading-6 text-graphite">Your password opens your planner</p>
    </div>
  );
}
