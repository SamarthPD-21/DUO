import type { IsoDate } from "@/shared/types";

/** Calendar dates are handled as UTC noon, so no device timezone can move them to another day. */
const atNoon = (iso: IsoDate) => new Date(`${iso}T12:00:00Z`);
const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });

const LONG = format({ weekday: "short", day: "numeric", month: "short" });
const WEEKDAY = format({ weekday: "long" });
const DAY_MONTH = format({ day: "numeric", month: "short" });
const DAY_MONTH_YEAR = format({ day: "numeric", month: "short", year: "numeric" });

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = atNoon(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = atNoon(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Whole days from one date to another; negative when `to` is earlier. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((atNoon(to).getTime() - atNoon(from).getTime()) / 86_400_000);
}

/** The Monday starting the week that holds a date. */
export function mondayOf(iso: IsoDate): IsoDate {
  return addDays(iso, -((atNoon(iso).getUTCDay() + 6) % 7));
}

/** "Wed 23 Dec" */
export function formatLongDate(iso: IsoDate): string {
  return LONG.format(atNoon(iso)).replace(",", "");
}

/** Further away than this, a date needs its year to be clear. */
const YEAR_NEEDED_DAYS = 180;

/** The way someone would say it: "today", "tomorrow", "Friday", "3 Jan" or "3 Jan 2028". */
export function sayDate(iso: IsoDate, today: IsoDate): string {
  const days = daysBetween(today, iso);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days > 1 && days < 7) return WEEKDAY.format(atNoon(iso));
  return (Math.abs(days) < YEAR_NEEDED_DAYS ? DAY_MONTH : DAY_MONTH_YEAR).format(atNoon(iso));
}

/** "due today", "3 days late" or "due Friday" */
export function sayDue(iso: IsoDate, today: IsoDate): string {
  const late = daysBetween(iso, today);
  if (late <= 0) return `due ${sayDate(iso, today)}`;
  return late === 1 ? "1 day late" : `${late} days late`;
}

/** "17–23 Dec", or "28 Dec–3 Jan" across months */
export function formatRange(from: IsoDate, to: IsoDate): string {
  const end = DAY_MONTH.format(atNoon(to));
  const start =
    from.slice(0, 7) === to.slice(0, 7) ? String(atNoon(from).getUTCDate()) : DAY_MONTH.format(atNoon(from));
  return `${start}–${end}`;
}

/** The calendar date and HH:MM of an instant in the given zone. */
export function zoneClock(at: number, timeZone: string): { date: IsoDate; time: string } {
  const [date, time] = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(at)
    .split(" ");
  return { date, time };
}

export function todayIso(now: number, timeZone: string): IsoDate {
  return zoneClock(now, timeZone).date;
}

/** Minutes since midnight for HH:MM; "24:00" is 1440. */
export function clockMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
