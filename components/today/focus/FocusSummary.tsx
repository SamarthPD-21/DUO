import { formatMinutes, relativeDate } from "@/lib/client/date";
import type { FocusSession } from "@/lib/types";

export function FocusSummary({
  date,
  sessions,
}: {
  date: string;
  sessions: FocusSession[];
}) {
  const totalMinutes = sessions.reduce(
    (sum, session) => sum + session.minutes,
    0,
  );

  return (
    <div className="mt-4 flex items-center justify-between rounded-xl border border-line px-3.5 py-3">
      <div>
        <p className="text-xs text-faint">Your focus ({relativeDate(date)})</p>
        <p className="font-display text-xl font-bold tabular-nums text-chalk">
          {formatMinutes(totalMinutes)}
        </p>
        <p className="text-2xs text-faint">
          {sessions.length} {sessions.length === 1 ? "session" : "sessions"} logged
        </p>
      </div>
      <p className="max-w-[9rem] text-right text-2xs leading-relaxed text-faint">
        Every 5 focused minutes = 1 team XP.
      </p>
    </div>
  );
}
