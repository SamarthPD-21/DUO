"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { calm } from "@/client/core/motion";

const SUGGESTIONS = ["Thinking of you", "Proud of you"] as const;
/** Hearts that already grew in this tab: each arrival is greeted once. */
const grown = new Set<number>();

const SEND_HEARTS = [
  { x: -9, size: 12, delay: 0 },
  { x: 0, size: 14, delay: 0.06 },
  { x: 9, size: 11, delay: 0.12 },
] as const;

/** Two gentle starts that fill an empty draft. Nothing is sent until Send. */
export function Suggestions({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="space-y-1">
      <p className="meta">Quick replies</p>
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((text) => (
          <button
            key={text}
            type="button"
            className="min-h-[44px] rounded-[10px] bg-[var(--color-mint,#E4F1E8)] px-3 text-[0.9375rem] text-ink"
            onClick={() => onPick(text)}
          >
            {text}
          </button>
        ))}
        <button
          type="button"
          aria-label="Add a heart"
          className="min-h-[44px] rounded-[10px] bg-[var(--color-mint,#E4F1E8)] px-3 text-[0.9375rem] text-ink"
          onClick={() => onPick("♥")}
        >
          ♥
        </button>
      </div>
    </div>
  );
}

/** Send love: three hearts rise up to 20px and fade after a confirmed send. Decorative only. */
export function SendHearts({ seq, reduced }: { seq: number; reduced: boolean }) {
  const [live, setLive] = useState(0);

  useEffect(() => {
    if (seq === 0 || reduced) return;
    const on = window.setTimeout(() => setLive(seq), 0);
    const off = window.setTimeout(() => setLive(0), 950);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
    };
  }, [seq, reduced]);

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      <AnimatePresence>
        {live !== 0 && !reduced
          ? SEND_HEARTS.map((h, i) => (
              <motion.span
                key={`${live}-${i}`}
                data-testid="send-heart"
                className="absolute left-1/2 top-0 text-rose"
                style={{ fontSize: h.size, marginLeft: -h.size / 2 }}
                initial={{ opacity: 0.9, y: 0, x: 0 }}
                animate={{ opacity: 0, y: -20, x: h.x }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: calm.float.ease, delay: h.delay }}
              >
                ♥
              </motion.span>
            ))
          : null}
      </AnimatePresence>
    </span>
  );
}

/** Mail arrived: a newly displayed incoming message gets one heart that grows from .85, once per id. */
export function MailHeart({ id, reduced }: { id: number; reduced: boolean }) {
  const [grow] = useState(() => !grown.has(id));

  useEffect(() => {
    grown.add(id);
  }, [id]);

  const cls = "inline-block text-rose";
  if (!grow || reduced)
    return (
      <span aria-hidden="true" data-testid="mail-heart" className={cls}>
        ♥
      </span>
    );
  return (
    <motion.span
      aria-hidden="true"
      data-testid="mail-heart"
      data-state="growing"
      className={cls}
      initial={{ scale: 0.85 }}
      animate={{ scale: 1 }}
      transition={calm.pop}
    >
      ♥
    </motion.span>
  );
}
