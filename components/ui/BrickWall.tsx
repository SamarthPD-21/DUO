"use client";

import { motion, useReducedMotion } from "motion/react";
import { springs } from "@/lib/client/motion";
import { cn } from "@/lib/client/theme";

const MAX_PER_ROW = 8;

function rowsFor(total: number): number[] {
  if (total <= 0) return [];
  const rowCount = Math.ceil(total / MAX_PER_ROW);
  const perRow = Math.ceil(total / rowCount);
  const rows: number[] = [];
  for (let left = total; left > 0; left -= perRow) rows.push(Math.min(perRow, left));
  return rows;
}

/**
 * One brick per planned item; finished items light up in the owner's colour.
 * Rows are offset like a real wall. Purely visual: the caller announces progress in text.
 */
export function BrickWall({
  done,
  total,
  color,
  size = "lg",
  className,
}: {
  done: number;
  total: number;
  color: string;
  size?: "sm" | "lg";
  className?: string;
}) {
  const reduce = useReducedMotion();
  const rows = rowsFor(total);
  const height = size === "lg" ? "h-4 sm:h-[1.125rem]" : "h-2.5";
  const gap = size === "lg" ? "gap-1.5" : "gap-1";
  const complete = total > 0 && done >= total;
  const fill = complete ? "var(--color-team)" : color;

  if (total === 0) {
    return (
      <div aria-hidden="true" className={cn("flex", gap, className)}>
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={cn("flex-1 rounded-[5px] bg-ink-700/70", height)} />
        ))}
      </div>
    );
  }

  let index = 0;
  return (
    <div aria-hidden="true" className={cn("flex flex-col", gap, className)}>
      {rows.map((count, row) => (
        <div key={row} className={cn("flex", gap, row % 2 === 1 && "pl-[6%]")}>
          {Array.from({ length: count }, () => {
            const position = index++;
            const lit = position < done;
            return (
              <span
                key={position}
                className={cn("relative flex-1 overflow-hidden rounded-[5px] bg-ink-700/80", height)}
              >
                <motion.span
                  className="absolute inset-0 rounded-[5px]"
                  style={{ backgroundColor: fill, transformOrigin: "50% 100%" }}
                  initial={false}
                  animate={lit
                    ? { opacity: 1, scaleY: 1, y: 0 }
                    : { opacity: 0, scaleY: reduce ? 1 : 0.35, y: reduce ? 0 : 5 }}
                  transition={reduce ? { duration: 0 } : springs.bouncy}
                />
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
