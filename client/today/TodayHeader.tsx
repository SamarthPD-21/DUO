"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { formatLongDate } from "@/client/core/dates";
import { useCalmMotion } from "@/client/core/motion";
import type { UserId } from "@/shared/types";
import { flagKey } from "@/client/timer/timerState";
import { readFlag, writeFlag } from "./flags";

const HAND = [
  "M7 11V5.5a1.5 1.5 0 0 1 3 0V11",
  "M10 10.5V4.5a1.5 1.5 0 0 1 3 0V10.5",
  "M13 10.5V5.5a1.5 1.5 0 0 1 3 0v6",
  "M16 11.5V8a1.5 1.5 0 0 1 3 0v5.5c0 3-2.2 5.5-5.5 5.5h-1c-2 0-3.7-.9-4.8-2.4L5 13.5a1.6 1.6 0 0 1 2.6-1.8L9 13.6",
];

/**
 * First hello: a short wave on the first Today visit per viewer and local day.
 * Reduced motion shows a still hand. The slot is reserved so nothing shifts.
 */
function Wave({ owner, today }: { owner: UserId; today: string }) {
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
    <span className="inline-flex h-6 w-6 items-center justify-center" aria-hidden="true">
      {show ? (
        <motion.svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          className="origin-[70%_70%]"
          data-testid="first-hello"
          initial={reduced ? false : { rotate: 0 }}
          animate={reduced ? { rotate: 0 } : { rotate: [0, 10, -10, 10, -10, 0] }}
          transition={reduced ? { duration: 0 } : { duration: 0.48, ease: "easeInOut" }}
        >
          {HAND.map((d) => (
            <path
              key={d}
              d={d}
              stroke="#52605A"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </motion.svg>
      ) : null}
    </span>
  );
}

export function TodayHeader({
  owner,
  date,
  today,
  marked,
  inkSeq,
  hasMission,
  canCheckin,
  onIntention,
  onCheckin,
  onChat,
  unread,
  partnerName,
}: {
  owner: UserId;
  date: string;
  today: string;
  marked: boolean;
  /** Set while First ink draws the date strokes; otherwise they rest in their final state. */
  inkSeq: number | null;
  hasMission: boolean;
  canCheckin: boolean;
  onIntention: () => void;
  onCheckin: () => void;
  onChat: () => void;
  unread: number;
  partnerName: string;
}) {
  const router = useRouter();
  const dateRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef<HTMLDetailsElement>(null);
  const isToday = date === today;

  function choose(fn: () => void) {
    if (optionsRef.current) optionsRef.current.open = false;
    fn();
  }

  function pickDate() {
    const input = dateRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") input.showPicker();
    else input.click();
  }

  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-[1.875rem] leading-[2.25rem] font-[650] text-ink">
            <button
              type="button"
              className="text-left underline decoration-rule underline-offset-4 hover:decoration-pine"
              onClick={pickDate}
            >
              {formatLongDate(date)}
            </button>
          </h1>
          <Wave owner={owner} today={today} />
          <input
            ref={dateRef}
            type="date"
            className="sr-only"
            aria-label="Pick a date"
            value={date}
            onChange={(e) => {
              const v = e.target.value;
              if (v) router.push(v === today ? "/" : `/?date=${v}`);
            }}
          />
          {!isToday ? (
            <button type="button" className="btn-link ml-1" onClick={() => router.push("/")}>
              Today
            </button>
          ) : null}
        </div>
        {marked || inkSeq !== null ? (
          <svg
            key={inkSeq ?? "rest"}
            aria-hidden="true"
            focusable="false"
            data-testid="date-ink"
            data-state={inkSeq !== null ? "drawing" : "rest"}
            width="72"
            height="10"
            viewBox="0 0 72 10"
            className={inkSeq !== null ? "duo-mark mt-1 block" : "mt-1 block"}
          >
            <line x1="1" y1="2" x2="44" y2="2" stroke="#232C28" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="1" y1="8" x2="62" y2="8" stroke="#963F30" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        ) : (
          <div className="mt-1 h-[10px]" aria-hidden="true" />
        )}
      </div>
      <div className="flex shrink-0 flex-row-reverse items-center gap-1">
        <button
          type="button"
          className="btn-ghost gap-2"
          aria-haspopup="dialog"
          aria-label={
            unread > 0 ? `Chat with ${partnerName}, ${unread} unread messages` : `Chat with ${partnerName}`
          }
          onClick={onChat}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 4h16v12H9l-5 4V4Z" />
          </svg>
          Chat
          {unread > 0 ? (
            <span className="text-pine" aria-hidden="true">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </button>
        <details ref={optionsRef} className="relative">
          <summary
            className={
              "flex min-h-[44px] cursor-pointer list-none items-center gap-1 rounded-[var(--radius-action,10px)] " +
              "px-3 text-[0.875rem] font-semibold text-graphite hover:text-ink"
            }
          >
            Date options
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div className="absolute right-0 z-10 mt-1 w-44 border border-rule bg-paper p-2 shadow-sm">
            <button
              type="button"
              className="btn-link w-full justify-start"
              onClick={() => choose(onIntention)}
            >
              {hasMission ? "Edit intention" : "Set intention"}
            </button>
            {canCheckin ? (
              <button
                type="button"
                className="btn-link w-full justify-start"
                onClick={() => choose(onCheckin)}
              >
                Check in
              </button>
            ) : null}
          </div>
        </details>
      </div>
    </div>
  );
}
