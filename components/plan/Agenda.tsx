"use client";

import { AnimatePresence } from "motion/react";
import { isToday } from "@/lib/client/date";
import { MEMBERS } from "@/lib/client/theme";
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
  const counts = (["samu", "sansu"] as const).map((id) => ({
    id,
    count: items.filter((item) => item.who === id || item.who === "both").length,
  }));

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
        <h3 className="font-display text-lg font-semibold text-chalk">
          {isToday(date) ? "Today" : dayLong(date)}
        </h3>
        <p className="text-xs text-faint">
          {counts.map((entry, index) => (
            <span key={entry.id}>
              {index > 0 ? " · " : ""}
              <span style={{ color: MEMBERS[entry.id].accentText }}>{MEMBERS[entry.id].nickname}</span> {entry.count}
            </span>
          ))}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm text-muted">Nothing planned. A quiet day, or room for one focused block.</p>
          <button type="button" className="btn-ghost mt-3" onClick={onAdd}>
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
