import { formatMinutes, relativeDate } from "@/lib/client/date";
import type { FocusSession } from "@/lib/types";

export function FocusSummary({ date, sessions }: { date: string; sessions: FocusSession[] }) {
  const total = sessions.reduce((sum, session) => sum + session.minutes, 0);
  return (
    <p className="mt-4 text-center text-sm text-faint">
      {relativeDate(date)}:{" "}
      <span className="tabular text-soft">{formatMinutes(total)}</span> in {sessions.length}{" "}
      {sessions.length === 1 ? "session" : "sessions"}
    </p>
  );
}
