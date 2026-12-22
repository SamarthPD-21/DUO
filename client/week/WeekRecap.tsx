"use client";

import { useState } from "react";
import { Sheet } from "@/client/ui/Sheet";
import { Chevron } from "./WeekArt";
import { recapSentences, weekRange, type Recap } from "./weekInsights";

/**
 * "Week so far" (or "Week recap" for a past week) beside the heading. Always counts both
 * people, whatever the agenda filter. Planned time is never credited as focus.
 */
export function WeekRecap({ recap, from }: { recap: Recap | null; from: string }) {
  const [open, setOpen] = useState(false);
  if (!recap) return null;
  const title = recap.kind === "recap" ? "Week recap" : "Week so far";
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="btn-link shrink-0 gap-1 font-semibold no-underline"
        onClick={() => setOpen(true)}
      >
        {title}
        <Chevron />
      </button>
      <Sheet open={open} title={title} onClose={() => setOpen(false)}>
        <div className="space-y-3 pb-2">
          <p className="meta">{weekRange(from)} · for both of you</p>
          {recapSentences(recap).map((s) => (
            <p key={s} className="text-[1.0625rem] leading-6 text-ink">
              {s}
            </p>
          ))}
        </div>
      </Sheet>
    </>
  );
}
