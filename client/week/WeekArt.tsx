"use client";

import { motion } from "motion/react";
import type { UserId } from "@/shared/types";
import { calm } from "@/client/core/motion";

const INK = "#232C28";
const PINE = "#206149";
const CLAY = "#963F30";
const STROKE = {
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
};

/** Square end mark for Samu, round for Sansu. Always shown next to a name. */
export function IdentityMark({ who }: { who: UserId | "both" }) {
  if (who === "both") {
    return (
      <span aria-hidden="true" className="inline-flex gap-0.5 align-middle">
        <IdentityMark who="samu" />
        <IdentityMark who="sansu" />
      </span>
    );
  }
  const shape = who === "samu" ? "rounded-[1px] bg-samu" : "rounded-full bg-sansu";
  return <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 align-middle ${shape}`} />;
}

export function Chevron({
  dir = "right",
  className = "",
}: {
  dir?: "left" | "right" | "down";
  className?: string;
}) {
  const d = dir === "left" ? "M12 5 7 10l5 5" : dir === "down" ? "M5 8l5 5 5-5" : "M8 5l5 5-5 5";
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      className={className}
      focusable="false"
    >
      <path d={d} stroke="currentColor" {...STROKE} />
    </svg>
  );
}

/** A calendar page with its corner folded down, drawn in the logo's two strokes. */
export function FoldedCalendar() {
  return (
    <svg aria-hidden="true" focusable="false" width="40" height="40" viewBox="0 0 40 40" className="shrink-0">
      <path d="M7 9h26v18l-6 6H7z" stroke={INK} {...STROKE} />
      <path d="M33 27h-6v6" stroke={INK} {...STROKE} />
      <path d="M13 5v6M27 5v6" stroke={INK} {...STROKE} />
      <path d="M11 17h14" stroke={INK} {...STROKE} />
      <path d="M11 22c4 0 9 0 12-1.5" stroke={CLAY} {...STROKE} />
    </svg>
  );
}

const CHECK = "M3 9.5 7 13.5 15 4.5";

function Check({ color, x, play }: { color: string; x: number; play: boolean }) {
  if (!play) return <path d={CHECK} transform={`translate(${x} 0)`} stroke={color} {...STROKE} />;
  return (
    <motion.path
      d={CHECK}
      transform={`translate(${x} 0)`}
      stroke={color}
      {...STROKE}
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.28, ease: calm.ease }}
    />
  );
}

/**
 * A check, or two checks joined by a short tie when both featured goals are complete.
 * Drawn over 280ms only when `play` is set by a confirmed last step; otherwise static.
 */
export function DrawnCheck({ paired = false, play = false }: { paired?: boolean; play?: boolean }) {
  const width = paired ? 40 : 18;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={width}
      height="18"
      viewBox={`0 0 ${width} 18`}
      className="pointer-events-none inline-block shrink-0 align-middle"
    >
      <Check color={PINE} x={0} play={play} />
      {paired ? <path d="M16 15c2 2 4 2 6 0" stroke={INK} {...STROKE} /> : null}
      {paired ? <Check color={CLAY} x={22} play={play} /> : null}
    </svg>
  );
}
