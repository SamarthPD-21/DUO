import { body, requireUser, route } from "@/lib/server/http";
import { classTimes, oneOf, text, weekday } from "@/lib/server/validate";
import { createClass, listClasses } from "@/lib/server/repos/classes";

export async function GET() {
  return route(async () => {
    await requireUser();
    return listClasses();
  });
}

export async function POST(req: Request) {
  return route(async () => {
    const user = await requireUser();
    const input = await body(req);
    const { start, end } = classTimes(input.start, input.end);
    return createClass(user, {
      title: text(input.title, "title", 80),
      weekday: weekday(input.weekday),
      start,
      end,
      location: text(input.location ?? "", "location", 80, false),
      who: oneOf(input.who, "who", ["samu", "sansu", "both"] as const),
      note: text(input.note ?? "", "note", 500, false),
    });
  });
}
