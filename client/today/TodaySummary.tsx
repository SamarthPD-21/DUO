"use client";

import Link from "next/link";
import { useNow } from "@/client/core/useNow";
import type { Day } from "@/shared/types";
import { contestWhen, dueOn, myContests, nextSlot } from "./agenda";

type Row = { key: string; when: string; what: string; note?: string; urgent?: boolean };

/** What the day already holds: the next appointment, anything due and contests joined. */
function summaryRows(day: Day, now: number): Row[] {
  const next = nextSlot(day, now);
  const rows: Row[] = next
    ? [
        {
          key: next.key,
          when: next.start,
          what: next.kind === "Contest" ? `Contest · ${next.title}` : next.title,
          note: next.note,
        },
      ]
    : [];
  for (const deadline of dueOn(day)) {
    rows.push({
      key: `d-${deadline.id}`,
      when: "Due",
      what: deadline.isEstimate ? `${deadline.title} (estimated)` : deadline.title,
      urgent: true,
    });
  }
  for (const contest of myContests(day)) {
    const key = `k-${contest.id}`;
    if (key !== next?.key) {
      rows.push({ key, when: "Contest", what: `${contest.name} ${contestWhen(contest, day)}` });
    }
  }
  return rows;
}

export function TodaySummary({ day }: { day: Day }) {
  const rows = summaryRows(day, useNow(30_000));
  if (rows.length === 0) return null;
  return (
    <ul aria-label="On the calendar" className="divide-y divide-rule border-y border-rule">
      {rows.map((row) => (
        <li key={row.key}>
          <Link
            href={`/week?date=${day.date}`}
            className="grid min-h-[44px] grid-cols-[3.75rem_minmax(0,1fr)_auto] items-center gap-x-2 text-ink no-underline"
          >
            <span className={row.urgent ? "text-[0.875rem] font-semibold text-clay" : "meta"}>
              {row.when}
            </span>
            <span className="py-2">{row.what}</span>
            {row.note ? <span className="meta">{row.note}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
