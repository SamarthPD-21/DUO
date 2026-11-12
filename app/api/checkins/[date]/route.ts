/* eslint-disable @typescript-eslint/no-explicit-any */
import { getDb } from "@/lib/server/db";
import { body, requireUser, route } from "@/lib/server/http";
import { date, int, numberRange, text } from "@/lib/server/validate";
type C = {
  params: Promise<{
    date: string;
  }>;
};
const shape = (r: any) =>
  r
    ? ({
      userId: r.user_id,
      date: r.date,
      energy: Number(r.energy),
      mood: Number(r.mood),
      hours: Number(r.hours),
      wins: r.wins,
      blockers: r.blockers,
      tomorrow: r.tomorrow,
    })
    : null;
export async function GET(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(), d = date((await params).date);
    return shape(
      getDb().prepare("SELECT * FROM checkins WHERE user_id=? AND date=?").get(
        u,
        d,
      ),
    );
  });
}
export async function PUT(req: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(),
      d = date((await params).date),
      b = await body(req);
    const energy = int(b.energy, "energy", 1, 5),
      mood = int(b.mood, "mood", 1, 5);
    const hours = numberRange(b.hours, "hours", 0, 24);
    const wins = text(b.wins ?? "", "wins", 2000, false),
      blockers = text(b.blockers ?? "", "blockers", 2000, false),
      tomorrow = text(b.tomorrow ?? "", "tomorrow", 2000, false);
    getDb().prepare(
      "INSERT INTO checkins(user_id,date,energy,mood,hours,wins,blockers,tomorrow) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET energy=excluded.energy,mood=excluded.mood,hours=excluded.hours,wins=excluded.wins,blockers=excluded.blockers,tomorrow=excluded.tomorrow",
    ).run(u, d, energy, mood, hours, wins, blockers, tomorrow);
    return shape(
      getDb().prepare("SELECT * FROM checkins WHERE user_id=? AND date=?").get(
        u,
        d,
      ),
    );
  });
}
