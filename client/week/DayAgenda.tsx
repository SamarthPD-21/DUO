"use client";

import type { Block, ClassSlot, UserId } from "@/shared/types";
import type { AgendaItem } from "./weekAgenda";
import { IdentityMark } from "./WeekArt";

const EDIT_BUTTON = "btn-link min-w-[44px] justify-end shrink-0";

function itemMeta(it: AgendaItem) {
  const track = it.trackName ? ` · ${it.trackName}` : "";
  const kind = it.kind !== "Class" && it.kind !== "Block" ? ` · ${it.kind}` : "";
  return `${it.owner}${track}${kind}${it.overlap ? " · Overlaps" : ""}`;
}

function AgendaRow({
  it,
  meId,
  today,
  busyBlock,
  onToggleBlock,
  onEditBlock,
  onEditClass,
}: {
  it: AgendaItem;
  meId: UserId;
  today: string;
  busyBlock: number | null;
  onToggleBlock: (b: Block) => void;
  onEditBlock: (b: Block) => void;
  onEditClass: (c: ClassSlot) => void;
}) {
  const ownBlock = it.kind === "Block" && it.block && it.block.userId === meId ? it.block : null;
  const partnerDoneBlock = it.kind === "Block" && it.block && it.block.userId !== meId && it.block.done;
  const slot = it.kind === "Class" ? it.slot : undefined;
  return (
    <li className="py-2">
      <div className="flex items-start justify-between gap-3">
        {ownBlock ? (
          <label className="flex h-[44px] w-[44px] shrink-0 items-center justify-center">
            <span className="sr-only">
              {ownBlock.done ? `Mark ${ownBlock.title} as not done` : `Mark ${ownBlock.title} as done`}
            </span>
            <input
              type="checkbox"
              checked={ownBlock.done}
              disabled={ownBlock.date > today || busyBlock === ownBlock.id}
              onChange={() => onToggleBlock(ownBlock)}
              className="h-5 w-5 rounded-[4px] border border-graphite accent-[#206149]"
            />
          </label>
        ) : null}
        <div className="min-w-0 flex-1">
          <p
            className={`text-[1rem] break-words ${it.block?.done ? "text-graphite line-through" : "text-ink"}`}
          >
            <span className="meta mr-3 inline-block min-w-[6.25rem] tabular-nums">
              {it.end ? `${it.time}–${it.end}` : it.time}
            </span>
            {partnerDoneBlock ? "✓ " : ""}
            {it.title}
          </p>
          <p className="meta mt-0.5 flex items-center gap-1.5">
            <IdentityMark who={it.who} />
            <span>{itemMeta(it)}</span>
          </p>
        </div>
        {ownBlock ? (
          <button type="button" className={EDIT_BUTTON} onClick={() => onEditBlock(ownBlock)}>
            Edit
          </button>
        ) : null}
        {slot ? (
          <button type="button" className={EDIT_BUTTON} onClick={() => onEditClass(slot)}>
            Edit
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** The selected day's plans, in time order, with own blocks tickable in place. */
export function DayAgenda({
  items,
  freeLabel,
  ...row
}: {
  items: AgendaItem[];
  freeLabel: string;
  meId: UserId;
  today: string;
  busyBlock: number | null;
  onToggleBlock: (b: Block) => void;
  onEditBlock: (b: Block) => void;
  onEditClass: (c: ClassSlot) => void;
}) {
  if (items.length === 0) return <p className="text-[1.0625rem] leading-6 text-graphite">{freeLabel}</p>;
  return (
    <ul>
      {items.map((it) => (
        <AgendaRow key={it.id} it={it} {...row} />
      ))}
    </ul>
  );
}
