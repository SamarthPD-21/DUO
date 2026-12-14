import { addDays, parseISO } from "@/lib/client/date";
import type { PlanItem, TimeBlockInput } from "@/lib/types";

export type BlockKind = TimeBlockInput["kind"];

export const BLOCK_KINDS: Array<{ value: BlockKind; label: string }> = [
  { value: "focus", label: "Focus" },
  { value: "dsa", label: "DSA" },
  { value: "class", label: "Class" },
  { value: "other", label: "Other" },
];

export const ITEM_KIND_LABEL: Record<PlanItem["kind"], string> = {
  block: "Block",
  class: "Class",
  contest: "Contest",
  deadline: "Deadline",
};

const weekdayShort = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" });
const weekdayLong = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
const monthShort = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

/** Monday of the week that holds `iso`. */
export function weekStart(iso: string): string {
  const weekday = parseISO(iso).getUTCDay();
  return addDays(iso, -((weekday + 6) % 7));
}

export function weekDates(start: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function dayShort(iso: string): string {
  return weekdayShort.format(parseISO(iso));
}

export function dayNumber(iso: string): number {
  return parseISO(iso).getUTCDate();
}

export function dayLong(iso: string): string {
  return weekdayLong.format(parseISO(iso));
}

export function weekRange(start: string): string {
  return `${monthShort.format(parseISO(start))} – ${monthShort.format(parseISO(addDays(start, 6)))}`;
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

/** Blocks come back as plain numeric ids; anything else is not ours to edit. */
export function blockId(item: PlanItem): number | null {
  if (item.kind !== "block") return null;
  const id = Number(item.id);
  return Number.isInteger(id) ? id : null;
}
