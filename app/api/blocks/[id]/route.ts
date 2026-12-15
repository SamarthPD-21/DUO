import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, date, text, time, nullableId, oneOf, boolean } from "@/lib/server/validate";
import { updateBlock, deleteBlock } from "@/lib/server/repos/blocks";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["date", "start", "end", "title", "trackId", "kind", "done"]);
    const p: Parameters<typeof updateBlock>[2] = {};
    if (b.date !== undefined) p.date = date(b.date);
    if (b.start !== undefined) p.start = time(b.start, "start");
    if (b.end !== undefined) p.end = time(b.end, "end");
    if (b.title !== undefined) p.title = text(b.title, "title", 80);
    if (b.trackId !== undefined) p.trackId = nullableId(b.trackId, "trackId");
    if (b.kind !== undefined)
      p.kind = oneOf<"focus" | "dsa" | "class" | "other">(b.kind, "kind", [
        "focus",
        "dsa",
        "class",
        "other",
      ]);
    if (b.done !== undefined) p.done = boolean(b.done, "done");
    const r = updateBlock(u, idParam(id), p);
    if (!r) throw new HttpError(404, "missing");
    return r;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteBlock(u, idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
