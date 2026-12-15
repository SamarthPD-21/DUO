import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, text, time, weekday, oneOf } from "@/lib/server/validate";
import { listClasses, createClass } from "@/lib/server/repos/classes";
export async function GET(request: Request) {
  return route(async () => {
    await requireUser(request);
    return listClasses();
  });
}
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(
      b,
      ["weekday", "title", "start", "end", "location", "who", "note"],
      ["weekday", "title", "start", "end", "location", "who", "note"],
    );
    const r = createClass(u, {
      weekday: weekday(b.weekday),
      title: text(b.title, "title", 80),
      start: time(b.start, "start"),
      end: time(b.end, "end"),
      location: text(b.location, "location", 80, false),
      who: oneOf(b.who, "who", ["samu", "sansu", "both"]),
      note: text(b.note, "note", 500, false),
    });
    return json(r, 201);
  });
}
