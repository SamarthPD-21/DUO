import { body, requireUser, route } from "@/lib/server/http";
import { date, int, numberRange, text } from "@/lib/server/validate";
type C = {
  params: Promise<{
    date: string;
  }>;
};
import { getCheckin, saveCheckin } from "@/lib/server/repos/checkins";
export async function GET(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser(), d = date((await params).date);
    return getCheckin(u, d);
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
    return saveCheckin(u, d, { energy, mood, hours, wins, blockers, tomorrow });
  });
}
