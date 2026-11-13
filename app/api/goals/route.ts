import { body, HttpError, requireUser, route } from "@/lib/server/http";
import {
  date,
  nullableId,
  oneOf,
  text,
  ValidationError,
} from "@/lib/server/validate";
import { createGoal, listGoals } from "@/lib/server/repos/goals";
import { partnerOf } from "@/lib/server/people";
export async function GET(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      q = new URL(req.url).searchParams.get("user");
    const target = q === "partner"
      ? partnerOf(u)
      : q === null
      ? u
      : (() => {
        throw new ValidationError("Invalid user");
      })();
    return listGoals(target);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(),
      b = await body(req),
      title = text(b.title, "title", 200),
      description = text(b.description ?? "", "description", 2000, false),
      track = nullableId(b.trackId, "trackId"),
      target = b.targetDate === undefined || b.targetDate === null ||
          b.targetDate === ""
        ? null
        : date(b.targetDate, "targetDate"),
      status = b.status === undefined
        ? "active"
        : oneOf(b.status, "status", ["active", "done"] as const);
    const goal = createGoal(u, { title, description, trackId: track, targetDate: target, status });
    if (!goal) throw new HttpError(404, "not found");
    return goal;
  });
}
