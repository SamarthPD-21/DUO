"use client";

import type { Solve } from "@/shared/types";
import { platformName } from "./SolvePicker";
import { sourceLabel } from "./TodaySolves";

/** A compact list of one person's public solves: title, judge and whether it was accepted, estimated or logged. */
export function SolvesBreakdown({ solves }: { solves: Solve[] }) {
  if (solves.length === 0) return <p className="meta">No solves yet.</p>;
  return (
    <ul className="space-y-1">
      {solves.map((s, i) => (
        <li
          key={`${s.platform}-${s.url ?? s.title}-${i}`}
          className="text-[0.875rem] text-graphite break-words"
        >
          {s.title}{" "}
          <span className="meta">
            · {platformName(s.platform)} · {sourceLabel(s.source)}
          </span>
        </li>
      ))}
    </ul>
  );
}
