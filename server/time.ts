import { timeZone } from "./config";

const DAY_MS = 86_400_000;

const dayFormat = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

/** The planner's calendar date at a given instant. */
export function todayInZone(now = Date.now()): string {
  return dayFormat().format(now);
}

export function shiftDate(date: string, days: number): string {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

/** 1 for Monday to 7 for Sunday. */
export function weekdayOf(date: string): number {
  return ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
}

/** The first instant of a calendar date, including in zones that skip midnight when clocks change. */
export function startOfDay(date: string): number {
  const format = dayFormat();
  const anchor = Date.parse(`${date}T00:00:00Z`);
  let low = anchor - DAY_MS;
  let high = anchor + DAY_MS;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (format.format(middle) < date) low = middle + 1;
    else high = middle;
  }
  return low;
}
