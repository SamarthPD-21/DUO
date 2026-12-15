import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, text, nullableId, date, oneOf } from "@/lib/server/validate";
import { listGoals, createGoal } from "@/lib/server/repos/goals";
export async function GET(request: Request) {
  return route(async () => {
    await requireUser(request);
    return listGoals();
  });
}
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(
      b,
      ["title", "description", "trackId", "targetDate", "status"],
      ["title", "description", "trackId", "targetDate", "status"],
    );
    const g = createGoal(u, {
      title: text(b.title, "title", 200),
      description: text(b.description, "description", 2000, false),
      trackId: nullableId(b.trackId, "trackId"),
      targetDate: b.targetDate == null ? null : date(b.targetDate, "targetDate"),
      status: oneOf(b.status, "status", ["active", "done"]),
    });
    if (!g) throw new Error("missing");
    return json(g, 201);
  });
}
