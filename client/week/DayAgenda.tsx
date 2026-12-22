"use client";

import { cn } from "@/client/core/cn";
import type { Block, UserId } from "@/shared/types";
import type { AgendaItem } from "./weekAgenda";
import { IdentityMark } from "./WeekArt";

function aboutItem(item: AgendaItem) {
  const parts = [item.owner, item.trackName];
  if (item.kind !== "Class" && item.kind !== "Block") parts.push(item.kind);
  if (item.overlap) parts.push("Overlaps");
  return parts.filter(Boolean).join(" · ");
}

function AgendaRow({
  item,
  ownBlock,
  canTick,
  onTick,
  onOpen,
}: {
  item: AgendaItem;
  ownBlock: Block | null;
  canTick: boolean;
  onTick: (block: Block) => void;
  onOpen: (() => void) | null;
}) {
  const done = item.block?.done ?? false;
  const content = (
    <>
      <span className="text-[0.9375rem] leading-6 tabular-nums text-ink">
        {item.time === "—" ? <span className="text-graphite">All day</span> : item.time}
        {item.end ? <span className="block text-[0.8125rem] leading-5 text-graphite">{item.end}</span> : null}
      </span>
      <span className="min-w-0">
        <span className={cn("block leading-6 break-words", done ? "text-graphite line-through" : "text-ink")}>
          {item.title}
        </span>
        <span className="meta flex items-center gap-1.5">
          <IdentityMark who={item.who} />
          {aboutItem(item)}
          {done && !ownBlock ? " · Done" : ""}
        </span>
      </span>
    </>
  );
  const row =
    "grid min-h-[56px] min-w-0 flex-1 grid-cols-[3.25rem_minmax(0,1fr)] items-start gap-x-2 py-2 text-left";

  return (
    <li className="flex items-center">
      {onOpen ? (
        <button type="button" aria-haspopup="dialog" className={cn(row, "hover:bg-tint/60")} onClick={onOpen}>
          {content}
        </button>
      ) : (
        <div className={row}>{content}</div>
      )}
      {ownBlock ? (
        <label className="flex h-11 w-11 shrink-0 items-center justify-center">
          <span className="sr-only">
            {done ? `Mark ${ownBlock.title} as not done` : `Mark ${ownBlock.title} as done`}
          </span>
          <input
            type="checkbox"
            className="tick"
            checked={done}
            disabled={!canTick}
            onChange={() => onTick(ownBlock)}
          />
        </label>
      ) : null}
    </li>
  );
}

/** The selected day's plans in time order. Tapping one opens it; your own blocks can be ticked in place. */
export function DayAgenda({
  items,
  emptyText,
  meId,
  canTick,
  onTick,
  opener,
}: {
  items: AgendaItem[];
  emptyText: string;
  meId: UserId;
  canTick: (block: Block) => boolean;
  onTick: (block: Block) => void;
  /** What tapping an item does, or null when it has nothing to open. */
  opener: (item: AgendaItem) => (() => void) | null;
}) {
  if (items.length === 0) return <p className="text-[1.0625rem] leading-6 text-graphite">{emptyText}</p>;
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {items.map((item) => {
        const ownBlock = item.block?.userId === meId ? item.block : null;
        return (
          <AgendaRow
            key={item.id}
            item={item}
            ownBlock={ownBlock}
            canTick={ownBlock !== null && canTick(ownBlock)}
            onTick={onTick}
            onOpen={opener(item)}
          />
        );
      })}
    </ul>
  );
}
