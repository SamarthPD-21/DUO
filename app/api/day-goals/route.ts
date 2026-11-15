import { body, HttpError, json, requireUser, route } from "@/lib/server/http";
import { date, nullableId, text } from "@/lib/server/validate";
import { createDayGoal } from "@/lib/server/repos/dayGoals";

export async function POST(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const input = await body(req);
    const goal = createDayGoal(user, {
      date: date(input.date),
      title: text(input.title, "title", 120),
      trackId: nullableId(input.trackId, "trackId"),
    });
    if (goal === "limit") return json({ error: "A day can have at most 8 goals." }, 409);
    if (!goal) throw new HttpError(404, "not found");
    return goal;
  });
}
