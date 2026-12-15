import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, text, time, weekday, oneOf } from "@/lib/server/validate";
import { updateClass, deleteClass } from "@/lib/server/repos/classes";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["weekday", "title", "start", "end", "location", "who", "note"]);
    const p: Parameters<typeof updateClass>[1] = {};
    if (b.weekday !== undefined) p.weekday = weekday(b.weekday);
    if (b.title !== undefined) p.title = text(b.title, "title", 80);
    if (b.start !== undefined) p.start = time(b.start, "start");
    if (b.end !== undefined) p.end = time(b.end, "end");
    if (b.location !== undefined) p.location = text(b.location, "location", 80, false);
    if (b.who !== undefined)
      p.who = oneOf<"samu" | "sansu" | "both">(b.who, "who", ["samu", "sansu", "both"]);
    if (b.note !== undefined) p.note = text(b.note, "note", 500, false);
    if (!Object.keys(p).length) throw new Error("invalid");
    const r = updateClass(idParam(id), p);
    if (!r) throw new HttpError(404, "missing");
    return r;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteClass(idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
