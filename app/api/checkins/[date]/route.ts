import { body, guardWrites, requireUser, route } from "@/lib/server/http";
import { exactKeys, pastDate, int, numberRange, text } from "@/lib/server/validate";
import { saveCheckin } from "@/lib/server/repos/checkins";
export async function PUT(request: Request, { params }: { params: Promise<{ date: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { date: d } = await params;
    const b = await body(request);
    exactKeys(
      b,
      ["energy", "mood", "hours", "wins", "blockers", "tomorrow"],
      ["energy", "mood", "hours", "wins", "blockers", "tomorrow"],
    );
    return saveCheckin(u, pastDate(d), {
      energy: int(b.energy, "energy", 1, 5),
      mood: int(b.mood, "mood", 1, 5),
      hours: numberRange(b.hours, "hours", 0, 24),
      wins: text(b.wins, "wins", 2000, false),
      blockers: text(b.blockers, "blockers", 2000, false),
      tomorrow: text(b.tomorrow, "tomorrow", 2000, false),
    });
  });
}
