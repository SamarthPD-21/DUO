"use client";

import { AnimatePresence } from "motion/react";
import { isToday } from "@/lib/client/date";
import type { PlanItem, UserId } from "@/lib/types";
import { AgendaItem } from "./AgendaItem";
import { dayLong } from "./planUtils";

export function Agenda({
  date,
  items,
  meId,
  busyId,
  trackNames,
  onToggle,
  onDelete,
  onAdd,
}: {
  date: string;
  items: PlanItem[];
  meId: UserId;
  busyId: string | null;
  trackNames: Map<number, string>;
  onToggle: (item: PlanItem, done: boolean) => void;
  onDelete: (item: PlanItem) => void;
  onAdd: () => void;
}) {
  return (
    <div className="min-w-0">
      <div className="border-b border-line pb-2">
        <h3 className="font-display text-lg font-semibold text-chalk">
          {isToday(date) ? "Today" : dayLong(date)}
        </h3>
      </div>

      {items.length === 0 ? (
        <div className="flex items-center justify-between gap-3 py-3">
          <p className="text-sm text-muted">Nothing planned.</p>
          <button type="button" className="btn-ghost" onClick={onAdd}>
            Plan a block
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-line" aria-label="Agenda">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <AgendaItem
                key={`${item.kind}-${item.id}`}
                item={item}
                own={item.kind === "block" && item.who === meId}
                busy={busyId === item.id}
                trackName={item.trackId ? (trackNames.get(item.trackId) ?? null) : null}
                onToggle={(done) => onToggle(item, done)}
                onDelete={() => onDelete(item)}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
