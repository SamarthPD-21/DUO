import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys, pastDate, int, numberRange, plainText } from "@/lib/server/validate";
import { patchCheckin, saveCheckin } from "@/lib/server/repos/checkins";
import type { Checkin } from "@/lib/types";
const KEYS = ["energy", "mood", "hours", "wins", "blockers", "tomorrow"] as const;
type Params = { params: Promise<{ date: string }> };
/** Reflections are stored exactly as written: only their length and characters are checked. */
function fields(b: Record<string, unknown>): Partial<Checkin> {
  const out: Partial<Checkin> = {};
  if (b.energy !== undefined) out.energy = int(b.energy, "energy", 1, 5);
  if (b.mood !== undefined) out.mood = int(b.mood, "mood", 1, 5);
  if (b.hours !== undefined) out.hours = numberRange(b.hours, "hours", 0, 24);
  for (const key of ["wins", "blockers", "tomorrow"] as const) {
    if (b[key] !== undefined) out[key] = plainText(b[key], key, 2000);
  }
  return out;
}
export async function PUT(request: Request, { params }: Params) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { date: d } = await params;
    const b = await body(request);
    exactKeys(b, KEYS, KEYS);
    const date = pastDate(d);
    const f = fields(b);
    return saveCheckin(u, date, {
      energy: f.energy ?? 3,
      mood: f.mood ?? 3,
      hours: f.hours ?? 0,
      wins: f.wins ?? "",
      blockers: f.blockers ?? "",
      tomorrow: f.tomorrow ?? "",
    });
  });
}
/** Saves only the fields sent; a missing check-in starts from the defaults. */
export async function PATCH(request: Request, { params }: Params) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { date: d } = await params;
    const b = await body(request);
    exactKeys(b, KEYS);
    const date = pastDate(d);
    return patchCheckin(u, date, fields(b));
  });
}
