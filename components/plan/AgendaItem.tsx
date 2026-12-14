"use client";

import { motion } from "motion/react";
import { ExternalLinkIcon, TrashIcon } from "@/components/icons";
import { TickBox } from "@/components/ui/TickBox";
import { springs } from "@/lib/client/motion";
import { cn, whoTone } from "@/lib/client/theme";
import type { PlanItem } from "@/lib/types";
import { formatClock } from "@/components/dsa/format";
import { ITEM_KIND_LABEL } from "./planUtils";

export function AgendaItem({
  item,
  trackName,
  own,
  busy,
  onToggle,
  onDelete,
}: {
  item: PlanItem;
  trackName: string | null;
  own: boolean;
  busy: boolean;
  onToggle: (done: boolean) => void;
  onDelete: () => void;
}) {
  const tone = whoTone(item.who);
  const tickId = `plan-item-${item.kind}-${item.id}`;
  const time = item.start ? `${formatClock(item.start)}${item.end ? `–${formatClock(item.end)}` : ""}` : "All day";
  const meta = [ITEM_KIND_LABEL[item.kind], tone.label, trackName].filter(Boolean).join(" · ");

  return (
    <motion.li
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={springs.snappy}
      data-testid="plan-item"
      data-kind={item.kind}
      data-who={item.who}
      className="flex min-h-14 items-center gap-3 py-2"
    >
      <span className="tabular w-[5.75rem] shrink-0 text-sm text-soft">{time}</span>

      <span className="flex min-w-0 flex-1 items-start gap-2.5">
        <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full" style={{ backgroundColor: tone.color }} />
        <span className="min-w-0">
          {own ? (
            <label
              htmlFor={tickId}
              className={cn(
                "block cursor-pointer truncate text-[0.95rem] font-medium",
                item.done ? "text-faint line-through" : "text-chalk",
              )}
            >
              {item.title}
            </label>
          ) : item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "inline-flex max-w-full items-start gap-1.5 text-[0.95rem] font-medium text-chalk underline decoration-line-strong underline-offset-4 hover:decoration-chalk",
                item.kind === "contest" ? "line-clamp-2" : "",
              )}
            >
              <span className={cn("min-w-0", item.kind === "contest" ? "line-clamp-2" : "truncate")}>{item.title}</span>
              <ExternalLinkIcon className="mt-0.5 shrink-0 text-faint" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : (
            <span className={cn("block truncate text-[0.95rem] font-medium", item.done ? "text-faint line-through" : "text-chalk")}>
              {item.title}
            </span>
          )}
          <span className="mt-0.5 block truncate text-xs text-faint">
            {meta}
            {item.done ? " · done" : ""}
          </span>
        </span>
      </span>

      {own ? (
        <span className="flex shrink-0 items-center">
          <TickBox
            id={tickId}
            checked={Boolean(item.done)}
            busy={busy}
            color={tone.color}
            onChange={onToggle}
            testId="block-done"
          />
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-lg text-faint transition-colors duration-150 hover:bg-surface-2 hover:text-danger"
            aria-label={`Delete ${item.title}`}
            onClick={onDelete}
            data-testid="block-delete"
          >
            <TrashIcon size={16} />
          </button>
        </span>
      ) : null}
    </motion.li>
  );
}
