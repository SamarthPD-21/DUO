import { parseISO, todayISO, TZ } from "@/lib/client/date";
import type { ClassSlot } from "@/lib/types";

export const WEEKDAYS = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 7, short: "Sun", long: "Sunday" },
] as const;

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** ISO weekday (1 = Monday) for today in the app's timezone. */
export function todayWeekday(): number {
  const day = parseISO(todayISO()).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Minutes since midnight for "HH:MM". */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export function nowMinutes(): number {
  return toMinutes(clock.format(new Date()));
}

export function sortSlots(slots: ClassSlot[]): ClassSlot[] {
  return [...slots].sort((a, b) => a.weekday - b.weekday || toMinutes(a.start) - toMinutes(b.start));
}

/** Which of today's classes is running now, or failing that, the next one to start. */
export function liveMarker(today: ClassSlot[], now: number): { id: number; kind: "now" | "next" } | null {
  const running = today.find((slot) => toMinutes(slot.start) <= now && now < toMinutes(slot.end));
  if (running) return { id: running.id, kind: "now" };
  const next = today.find((slot) => toMinutes(slot.start) > now);
  return next ? { id: next.id, kind: "next" } : null;
}

export type WeekRun =
  | { kind: "day"; day: (typeof WEEKDAYS)[number]; slots: ClassSlot[] }
  | { kind: "free"; from: (typeof WEEKDAYS)[number]; to: (typeof WEEKDAYS)[number] };

/** The week as day rows, with each run of class-free days folded into one "Thu-Sun free" line. */
export function weekRuns(slots: ClassSlot[]): WeekRun[] {
  const runs: WeekRun[] = [];
  for (const day of WEEKDAYS) {
    const daySlots = slots.filter((slot) => slot.weekday === day.value);
    const last = runs[runs.length - 1];
    if (daySlots.length > 0) runs.push({ kind: "day", day, slots: daySlots });
    else if (last?.kind === "free") last.to = day;
    else runs.push({ kind: "free", from: day, to: day });
  }
  return runs;
}
