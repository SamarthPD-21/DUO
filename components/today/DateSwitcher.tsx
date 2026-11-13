import {
  addDays,
  formatShortDate,
  isToday,
  relativeDate,
  todayISO,
} from "@/lib/client/date";
import { cn } from "@/lib/client/theme";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";

export function DateSwitcher({
  date,
  onChange,
}: {
  date: string;
  onChange: (next: string) => void;
}) {
  const today = isToday(date);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn-icon"
        aria-label="Previous day"
        onClick={() => onChange(addDays(date, -1))}
      >
        <ChevronLeftIcon size={17} />
      </button>

      <div className="min-w-[9.5rem] text-center">
        <p className="font-display text-sm font-semibold text-white">
          {relativeDate(date)}
        </p>
        <p className="text-2xs text-faint">{formatShortDate(date)}</p>
      </div>

      <button
        type="button"
        className="btn-icon"
        aria-label="Next day"
        onClick={() => onChange(addDays(date, 1))}
      >
        <ChevronRightIcon size={17} />
      </button>

      <button
        type="button"
        className={cn("btn-ghost ml-1 px-3 py-1.5 text-xs", today && "opacity-50")}
        onClick={() => onChange(todayISO())}
        disabled={today}
      >
        Today
      </button>
    </div>
  );
}
