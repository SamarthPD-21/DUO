"use client";

import { cn, whoTone } from "@/lib/client/theme";
import type { ClassSlot } from "@/lib/types";
import { MapPinIcon } from "@/components/icons";

export function ClassRow({
  slot,
  marker,
  compact = false,
  onOpen,
}: {
  slot: ClassSlot;
  marker?: "now" | "next" | null;
  compact?: boolean;
  onOpen: (slot: ClassSlot) => void;
}) {
  const tone = whoTone(slot.who);

  return (
    <li data-testid="class-row">
      <button
        type="button"
        onClick={() => onOpen(slot)}
        aria-label={`${slot.title}, ${slot.start} to ${slot.end}, ${tone.label}. Edit`}
        className={cn(
          "flex w-full items-start gap-3 text-left transition-colors duration-150 hover:bg-surface-1",
          compact ? "rounded-lg px-2 py-2" : "min-h-14 px-1 py-3",
        )}
      >
        <span className={cn("tabular shrink-0 text-sm text-soft", compact ? "w-full" : "w-[6.5rem]")}>
          {slot.start}–{slot.end}
          {compact ? <span className="mt-0.5 block truncate text-chalk">{slot.title}</span> : null}
        </span>
        {!compact ? (
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tone.color }} />
              <span className="truncate text-[0.95rem] font-medium text-chalk">{slot.title}</span>
              {marker ? (
                <span
                  className={cn(
                    "badge shrink-0",
                    marker === "now" ? "bg-team text-night" : "border border-line-strong text-soft",
                  )}
                >
                  {marker === "now" ? "Now" : "Next"}
                </span>
              ) : null}
            </span>
            {slot.location ? (
              <span className="mt-0.5 flex items-center gap-1 text-xs text-faint">
                <MapPinIcon size={12} />
                <span className="truncate">{slot.location}</span>
              </span>
            ) : null}
          </span>
        ) : null}
      </button>
    </li>
  );
}
