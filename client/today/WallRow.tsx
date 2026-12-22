"use client";

import { motion } from "motion/react";
import type { UserId } from "@/shared/types";
import { calm } from "@/client/core/motion";
import type { DayKind, WallRow as Row } from "./bricks";

const INK = {
  samu: {
    fill: "bg-[var(--color-samu,#206149)]",
    tint: "bg-[var(--color-mint,#E4F1E8)]",
    shape: "rounded-[3px]",
  },
  sansu: {
    fill: "bg-[var(--color-sansu,#963F30)]",
    tint: "bg-[var(--color-peach,#FBE7DD)]",
    shape: "rounded-full",
  },
} as const;

/** Square end mark for Samu, round for Sansu: identity never rests on colour alone. */
export function EndMark({ who }: { who: UserId }) {
  const ink = INK[who];
  const shape = who === "samu" ? "rounded-[1px]" : "rounded-full";
  return <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 ${shape} ${ink.fill}`} />;
}

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 10" className="absolute inset-0 m-auto h-[8px] w-[8px]">
      <path d="M2 5.2 4.2 7.4 8 2.8" stroke="#FAF8F1" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Brick({
  who,
  fill,
  drop,
  reduced,
}: {
  who: UserId;
  fill: number;
  drop: number | null;
  reduced: boolean;
}) {
  const ink = INK[who];
  const base = `relative block h-[14px] min-w-0 max-w-[28px] flex-1 overflow-hidden ${ink.shape}`;
  const state = fill >= 1 ? "filled" : fill > 0 ? "partial" : "empty";
  if (fill >= 1) {
    const body = <Check />;
    if (drop !== null && !reduced) {
      return (
        <motion.span
          key={`drop-${drop}`}
          data-brick={state}
          data-dropping="true"
          className={`${base} ${ink.fill}`}
          initial={{ y: -5 }}
          animate={{ y: 0 }}
          transition={calm.spring}
        >
          {body}
        </motion.span>
      );
    }
    return (
      <span data-brick={state} className={`${base} ${ink.fill}`}>
        {body}
      </span>
    );
  }
  return (
    <span data-brick={state} className={`${base} ${ink.tint} border border-graphite`}>
      {fill > 0 ? (
        <span className={`absolute inset-y-0 left-0 ${ink.fill}`} style={{ width: `${fill * 100}%` }} />
      ) : null}
    </span>
  );
}

function WinStamp({ animate }: { animate: boolean }) {
  const cls =
    "ml-1.5 inline-block rounded-[4px] bg-[var(--color-butter,#F8E5AC)] px-1.5 font-semibold text-ink";
  if (!animate) return <span className={cls}>Day won</span>;
  return (
    <motion.span
      data-stamp="settling"
      className={cls}
      initial={{ rotate: -5, scale: 1.08 }}
      animate={{ rotate: 0, scale: 1 }}
      transition={calm.pop}
    >
      Day won
    </motion.span>
  );
}

function countText(row: Row, kind: DayKind) {
  if (kind === "future") return `${row.total} planned`;
  return `${row.done}/${row.total} tasks`;
}

function spoken(name: string, row: Row, kind: DayKind, won: boolean) {
  if (row.total === 0) return `${name}: list open, no tasks yet.`;
  if (kind === "future") return `${name}: ${row.total} ${row.total === 1 ? "task" : "tasks"} planned.`;
  return `${name}: ${row.done} of ${row.total} tasks done${won ? ", day won" : ""}.`;
}

/** One person's row of the wall: bricks fill from the left, exact count beside them. */
export function WallRow({
  who,
  name,
  row,
  kind,
  inset,
  won,
  stamp,
  drop,
  reduced,
  quiet,
}: {
  who: UserId;
  name: string;
  row: Row;
  kind: DayKind;
  inset: boolean;
  won: boolean;
  stamp: boolean;
  drop: number | null;
  reduced: boolean;
  /** True while the joint status text takes the counts' place. */
  quiet: boolean;
}) {
  const pad = inset ? "pl-2" : "";
  return (
    <div
      data-testid={`wall-row-${who}`}
      className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-3"
    >
      <span className={`flex min-w-0 items-center gap-1.5 text-[0.875rem] font-semibold text-ink ${pad}`}>
        <EndMark who={who} />
        <span className="truncate">{name}</span>
      </span>
      <span aria-hidden="true" className={`flex min-w-0 items-center gap-[3px] ${pad}`}>
        {row.total === 0 ? (
          <span className="block h-[2px] w-6 rounded-full bg-graphite" />
        ) : (
          row.bricks.map((b, i) => (
            <Brick key={i} who={who} fill={b.fill} drop={drop === i ? i : null} reduced={reduced} />
          ))
        )}
      </span>
      <span className="text-right text-[0.875rem] leading-5 text-graphite tabular-nums">
        <span className="sr-only">{spoken(name, row, kind, won)}</span>
        <span aria-hidden="true" className={quiet ? "invisible" : undefined}>
          {row.total === 0 ? "List open" : won ? `${row.done}/${row.total}` : countText(row, kind)}
          {won && row.total > 0 ? <WinStamp animate={stamp && !reduced} /> : null}
        </span>
      </span>
    </div>
  );
}
