import type { Agenda, Block, ClassSlot, Track, UserId } from "@/shared/types";

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Who = "samu" | "sansu" | "both";

export type AgendaItem = {
  time: string;
  end?: string;
  sortStart: number;
  sortEnd: number;
  title: string;
  owner: string;
  trackName?: string;
  who: Who;
  participants: UserId[];
  kind: "Deadline" | "Goal" | "Class" | "Block" | "Contest";
  id: string;
  block?: Block;
  slot?: ClassSlot;
  overlap: boolean;
  continuation?: boolean;
};

function minutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function localParts(ts: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ts));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

const everyone = (w: Who): UserId[] => (w === "both" ? ["samu", "sansu"] : [w]);

function contestItem(
  c: Agenda["contests"][number],
  visible: UserId[],
  day: string,
  tz: string,
  owner: string,
): AgendaItem {
  const start = localParts(c.startsAt, tz);
  const end = localParts(c.startsAt + c.durationS * 1000, tz);
  const startsToday = start.date === day;
  const time = startsToday ? start.time : "00:00";
  const endTime = c.durationS === 0 ? undefined : end.date === day ? end.time : "24:00";
  const sortEnd = endTime === undefined ? minutes(time) : endTime === "24:00" ? 1440 : minutes(endTime);
  return {
    time,
    end: endTime,
    sortStart: minutes(time),
    sortEnd,
    title: `${c.name}${startsToday ? "" : " (continues)"}`,
    owner,
    who: visible.length === 2 ? "both" : visible[0],
    participants: visible,
    kind: "Contest",
    id: `k-${c.id}`,
    overlap: false,
    continuation: !startsToday,
  };
}

const KIND_RANK: Record<AgendaItem["kind"], number> = {
  Deadline: 0,
  Goal: 1,
  Class: 2,
  Block: 3,
  Contest: 4,
};

function compareItems(a: AgendaItem, b: AgendaItem) {
  const startA = a.time === "—" ? -1 : a.sortStart;
  const startB = b.time === "—" ? -1 : b.sortStart;
  return startA - startB || KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.id.localeCompare(b.id);
}

const timed = (it: AgendaItem) => it.sortStart >= 0 && it.sortEnd > it.sortStart;

function overlaps(it: AgendaItem, o: AgendaItem) {
  return (
    timed(o) &&
    it.sortStart < o.sortEnd &&
    o.sortStart < it.sortEnd &&
    it.participants.some((p) => o.participants.includes(p))
  );
}

export function buildAgendaItems(
  day: Agenda,
  who: "both" | UserId,
  tz: string,
  tracks: Track[],
  nameOf: (id: UserId) => string,
  labelWho: (w: Who) => string,
): AgendaItem[] {
  const ownerFilter = (w: Who) => (who === "both" ? true : w === "both" || w === who);
  const untimed = { time: "—", sortStart: -1, sortEnd: -1, overlap: false };
  const items: AgendaItem[] = [];
  for (const d of day.deadlines) {
    if (!ownerFilter(d.who)) continue;
    items.push({
      ...untimed,
      title: `${d.title}${d.isEstimate ? " (estimated)" : ""}`,
      owner: labelWho(d.who),
      who: d.who,
      participants: everyone(d.who),
      kind: "Deadline",
      id: `d-${d.id}`,
    });
  }
  for (const g of day.goals) {
    if (!ownerFilter(g.userId)) continue;
    items.push({
      ...untimed,
      title: g.title,
      owner: nameOf(g.userId),
      who: g.userId,
      participants: [g.userId],
      kind: "Goal",
      id: `g-${g.id}`,
    });
  }
  for (const c of day.classes) {
    if (!ownerFilter(c.who)) continue;
    items.push({
      time: c.start,
      end: c.end,
      sortStart: minutes(c.start),
      sortEnd: minutes(c.end),
      title: `${c.title}${c.location ? ` · ${c.location}` : ""}`,
      owner: labelWho(c.who),
      who: c.who,
      participants: everyone(c.who),
      kind: "Class",
      id: `c-${c.id}`,
      slot: c,
      overlap: false,
    });
  }
  for (const b of day.blocks) {
    if (!ownerFilter(b.userId)) continue;
    const trackName = b.trackId
      ? tracks.find((t) => t.id === b.trackId && t.userId === b.userId)?.name
      : undefined;
    items.push({
      time: b.start,
      end: b.end,
      sortStart: minutes(b.start),
      sortEnd: minutes(b.end),
      title: b.title,
      owner: nameOf(b.userId),
      trackName,
      who: b.userId,
      participants: [b.userId],
      kind: "Block",
      id: `b-${b.id}`,
      block: b,
      overlap: false,
    });
  }
  for (const c of day.contests) {
    const visible = who === "both" ? c.going : c.going.filter((id) => id === who);
    if (visible.length === 0) continue;
    const owner = visible.length === 2 ? "Both" : nameOf(visible[0]);
    items.push(contestItem(c, visible, day.date, tz, owner));
  }
  items.sort(compareItems);
  return items.map((it, idx) => ({
    ...it,
    overlap: timed(it) && items.some((o, j) => j !== idx && overlaps(it, o)),
  }));
}
