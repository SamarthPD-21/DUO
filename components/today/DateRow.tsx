import { addDays, formatShortDate, isToday, relativeDate, todayISO } from "@/lib/client/date";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import type { Progress } from "./dayProgress";

/** `< Today, Tue 15 Dec >` plus the day's brick count, the number that wins the day. */
export function DateRow({
  date,
  onDateChange,
  mine,
  ready,
}: {
  date: string;
  onDateChange: (next: string) => void;
  mine: Progress;
  ready: boolean;
}) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" className="btn-icon -ml-2" aria-label="Previous day" onClick={() => onDateChange(addDays(date, -1))}>
        <ChevronLeftIcon size={18} />
      </button>
      <h1 id="day-heading" className="text-sm font-medium text-muted">
        <span className="text-chalk">{relativeDate(date)}</span>, {formatShortDate(date)}
      </h1>
      <button type="button" className="btn-icon" aria-label="Next day" onClick={() => onDateChange(addDays(date, 1))}>
        <ChevronRightIcon size={18} />
      </button>
      <span className="ml-auto flex items-center gap-2">
        {!isToday(date) ? (
          <button type="button" className="chip" onClick={() => onDateChange(todayISO())}>
            Back to today
          </button>
        ) : null}
        {ready && mine.total > 0 && mine.done === mine.total ? (
          <span className="text-xs font-medium text-team-text" aria-live="polite">
            Day won ✓
          </span>
        ) : null}
      </span>
    </div>
  );
}
