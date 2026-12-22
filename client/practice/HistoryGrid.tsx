"use client";

import type { UserId } from "@/shared/types";
import { isActive, type HistoryDay } from "./historyStats";

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const formatShortDate = (iso: string) => shortDate.format(new Date(`${iso}T12:00:00Z`));

const FILL: Record<UserId, string> = {
  samu: "var(--color-samu,#206149)",
  sansu: "var(--color-sansu,#963F30)",
};

function Half({ who, active, round }: { who: UserId; active: boolean; round: boolean }) {
  const colour = FILL[who];
  return (
    <span
      className={`inline-block h-[18px] w-[12px] border-[1.5px] ${round ? "rounded-r-full" : "rounded-[2px]"}`}
      style={{ borderColor: colour, background: active ? colour : "transparent" }}
    />
  );
}

/**
 * Four weeks in ink: 28 dates as four rows of seven, oldest first, ending today. Each square
 * has Samu's half (square end) and Sansu's half (round end), solid when that person solved.
 * The chart is decorative; the list view carries the same facts as text.
 */
export function HistoryGrid({ days, names }: { days: HistoryDay[]; names: Record<UserId, string> }) {
  const rows = [0, 1, 2, 3].map((r) => days.slice(r * 7, r * 7 + 7));
  return (
    <div className="space-y-3">
      <div aria-hidden="true" className="pointer-events-none space-y-1.5">
        {rows.map((row) => (
          <div key={row[0]?.date} className="flex items-center gap-1.5">
            <span className="meta w-10 shrink-0 text-right">
              {row[0] ? formatShortDate(row[0].date) : ""}
            </span>
            <div className="flex gap-[3px]">
              {row.map((d) => (
                <span key={d.date} className="flex gap-[2px] p-[2px]">
                  <Half who="samu" active={isActive(d.members.samu)} round={false} />
                  <Half who="sansu" active={isActive(d.members.sansu)} round />
                </span>
              ))}
            </div>
            <span className="meta w-10 shrink-0">
              {row.length ? formatShortDate(row[row.length - 1].date) : ""}
            </span>
          </div>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        <li className="meta flex items-center gap-1.5">
          <Half who="samu" active round={false} /> {names.samu} solved
        </li>
        <li className="meta flex items-center gap-1.5">
          <Half who="sansu" active round /> {names.sansu} solved
        </li>
        <li className="meta flex items-center gap-1.5">
          <Half who="samu" active={false} round={false} /> No recorded solve
        </li>
      </ul>
    </div>
  );
}
