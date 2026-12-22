"use client";

import { useRouter } from "next/navigation";
import type { Day } from "@/shared/types";
import { useNow } from "@/client/core/useNow";
import { contestWhen, dueOn, myContests, nextSlot } from "./agenda";

const ROW = "flex min-h-[44px] items-center justify-between gap-4";

/** Joined contests other than the one already shown as the next appointment. */
export function extraContests(day: Day, now: number) {
  const slot = nextSlot(day, now);
  return myContests(day).filter((c) => `k-${c.id}` !== slot?.key);
}

/** Extra contests as one line; moves below the entry when the page is crowded. */
export function ContestLine({ day, now }: { day: Day; now: number }) {
  const contests = extraContests(day, now);
  if (contests.length === 0) return null;
  return (
    <p className={`${ROW} text-[0.875rem] leading-5 text-ink`}>
      <span className="min-w-0">
        Contest · {contests[0].name} {contestWhen(contests[0], day)}
        {contests.length > 1 ? ` +${contests.length - 1}` : ""}
      </span>
    </p>
  );
}

/** The next appointment and anything due, ahead of the wall. Absent rows are omitted. */
export function TodaySummary({ day, contestsHere }: { day: Day; contestsHere: boolean }) {
  const router = useRouter();
  const now = useNow(30000);
  const slot = nextSlot(day, now);
  const due = dueOn(day);
  if (!slot && due.length === 0 && (!contestsHere || extraContests(day, now).length === 0)) return null;

  return (
    <div>
      {slot ? (
        <button
          type="button"
          className={`${ROW} w-full text-left`}
          onClick={() => router.push(`/week?date=${day.date}`)}
        >
          <span className="min-w-0 text-[1rem] text-ink">
            <span className="meta mr-3 inline-block min-w-[3.25rem] tabular-nums">{slot.start}</span>
            {slot.kind === "Contest" ? `Contest · ${slot.title}` : slot.title}
          </span>
          <span className="meta shrink-0">{slot.note}</span>
        </button>
      ) : null}
      {due.length > 0 ? (
        <p className={`${ROW} text-[0.875rem] leading-5 text-ink`}>
          <span className="min-w-0">
            Due {day.date === day.me.today ? "today" : "this day"} · {due[0].title}
            {due[0].isEstimate ? " (estimated)" : ""}
            {due.length > 1 ? ` +${due.length - 1}` : ""}
          </span>
        </p>
      ) : null}
      {contestsHere ? <ContestLine day={day} now={now} /> : null}
    </div>
  );
}
