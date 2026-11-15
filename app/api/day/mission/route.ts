import { body, requireUser, route } from "@/lib/server/http";
import { date, text } from "@/lib/server/validate";
import { setMission } from "@/lib/server/repos/dayGoals";

export async function PUT(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const input = await body(req);
    const day = date(input.date);
    const mission = text(input.mission, "mission", 140, false);
    return setMission(user, day, mission);
  });
}
