"use client";

const CARD =
  "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[10px] border border-rule bg-sheet px-3 py-2";

/**
 * One gentle suggestion under the Both filter: the first half hour free on both calendars.
 * Adding it only plans a block on the viewer's own calendar.
 */
export function StudyTogether({ time, onPlan }: { time: string | null; onPlan: (time: string) => void }) {
  if (!time) return null;
  return (
    <div className={CARD}>
      <p className="min-w-0">
        <span className="block text-[1rem] leading-6 font-semibold text-ink">Study together at {time}?</span>
        <span className="meta block">Free on both calendars</span>
      </p>
      <button type="button" className="btn-ghost" onClick={() => onPlan(time)}>
        Plan it
      </button>
    </div>
  );
}
