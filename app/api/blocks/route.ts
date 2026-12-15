import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, date, text, time, nullableId, oneOf } from "@/lib/server/validate";
import { createBlock } from "@/lib/server/repos/blocks";
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(
      b,
      ["date", "start", "end", "title", "trackId", "kind"],
      ["date", "start", "end", "title", "trackId", "kind"],
    );
    const r = createBlock(u, {
      date: date(b.date),
      start: time(b.start, "start"),
      end: time(b.end, "end"),
      title: text(b.title, "title", 80),
      trackId: nullableId(b.trackId, "trackId"),
      kind: oneOf(b.kind, "kind", ["focus", "dsa", "class", "other"]),
    });
    if (!r) throw new Error("missing");
    return json(r, 201);
  });
}
