"use client";

import { AnimatePresence, motion } from "motion/react";
import { calm, calmTransition } from "@/client/core/motion";

type Heart = { id: number; x: number; size: number; drift: number; delay: number };

export function HeartFloat({ hearts }: { hearts: Heart[] }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      <AnimatePresence>
        {hearts.map((h) => (
          <motion.span
            key={h.id}
            initial={{ opacity: 0.9, y: 0, x: 0, scale: 0.7 }}
            animate={{ opacity: 0, y: -36 - h.drift, x: h.x, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: calm.float.duration, ease: calm.float.ease, delay: h.delay }}
            className="absolute left-1/2 top-0 text-rose"
            style={{ fontSize: h.size, marginLeft: -h.size / 2 }}
          >
            ♥
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  );
}

export function HeartPop({ show, reduced }: { show: boolean; reduced: boolean }) {
  return (
    <span aria-hidden="true" className="pointer-events-none inline-flex w-5 justify-center">
      <AnimatePresence>
        {show ? (
          <motion.span
            key="pop"
            initial={{ opacity: 0, scale: 0.4, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={calmTransition(reduced, "pop")}
            className="text-rose"
          >
            ♥
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}

export function BeatHeart({ reduced }: { reduced: boolean }) {
  if (reduced)
    return (
      <span aria-hidden="true" className="ml-1.5 inline-block text-[0.75rem] text-rose">
        ♥
      </span>
    );
  return (
    <motion.span
      aria-hidden="true"
      className="ml-1.5 inline-block origin-center text-[0.75rem] text-rose"
      initial={{ scale: 1 }}
      animate={{ scale: [1, 1.18, 1] }}
      transition={{ duration: 0.6, ease: "easeInOut", times: [0, 0.35, 1] }}
    >
      ♥
    </motion.span>
  );
}
