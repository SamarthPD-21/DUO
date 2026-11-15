"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { motionTokens, springs } from "@/lib/client/motion";

/**
 * The finish line: a short full-screen moment. It is a modal dialog, so focus moves to its Close
 * button (a stray Space cannot un-tick the item behind it) and returns afterwards.
 */
export function DayWon({
  wonAt,
  partnerName,
  color,
  onDismiss,
}: {
  wonAt: number | null;
  partnerName: string;
  color: string;
  onDismiss: () => void;
}) {
  const reduce = useReducedMotion();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const open = wonAt !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      closeRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(onDismiss, 5000);
    return () => window.clearTimeout(timer);
  }, [open, onDismiss]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="day-won-title"
      aria-describedby="day-won-text"
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-night/90 p-0 text-chalk backdrop:bg-transparent"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClose={() => {
        if (open) onDismiss();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onDismiss();
      }}
    >
      {open ? (
        <div className="flex h-full flex-col items-center justify-center px-8 text-center">
          <motion.span
            aria-hidden="true"
            className="mb-6 grid grid-cols-3 gap-1.5"
            initial={reduce ? false : { scale: 0.6, rotate: -8 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={springs.bouncy}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <motion.span
                key={i}
                className="h-5 w-9 rounded-[5px]"
                style={{ backgroundColor: i % 2 === 0 ? color : "#ece9e2" }}
                initial={reduce ? false : { y: -40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ ...springs.bouncy, delay: reduce ? 0 : 0.06 * i }}
              />
            ))}
          </motion.span>
          <motion.h2
            id="day-won-title"
            className="font-display text-5xl font-extrabold text-chalk sm:text-6xl"
            style={{ fontVariationSettings: '"wdth" 80' }}
            initial={reduce ? false : { y: motionTokens.distance.lg, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ ...springs.gentle, delay: reduce ? 0 : 0.25 }}
          >
            Day won.
          </motion.h2>
          <p id="day-won-text" className="mt-3 max-w-xs text-base text-soft">
            Every brick is in. {partnerName} can see your wall from their side.
          </p>
          <button ref={closeRef} type="button" className="btn-ghost mt-10 min-h-11 px-5" onClick={onDismiss}>
            Close
          </button>
        </div>
      ) : null}
    </dialog>
  );
}
