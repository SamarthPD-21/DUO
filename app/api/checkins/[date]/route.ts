import { body, requireUser, route } from "@/lib/server/http";
import { date, int, numberRange, text } from "@/lib/server/validate";
import { getCheckin, saveCheckin } from "@/lib/server/repos/checkins";

type C = {
  params: Promise<{
    date: string;
  }>;
};
export async function GET(_r: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser();
    const d = date((await params).date);
    return getCheckin(u, d);
  });
}
export async function PUT(req: Request, { params }: C) {
  return route(async () => {
    const u = await requireUser();
    const d = date((await params).date);
    const b = await body(req);
    const energy = int(b.energy, "energy", 1, 5);
    const mood = int(b.mood, "mood", 1, 5);
    const hours = numberRange(b.hours, "hours", 0, 24);
    const wins = text(b.wins ?? "", "wins", 2000, false);
    const blockers = text(b.blockers ?? "", "blockers", 2000, false);
    const tomorrow = text(b.tomorrow ?? "", "tomorrow", 2000, false);
    return saveCheckin(u, d, { energy, mood, hours, wins, blockers, tomorrow });
  });
}
