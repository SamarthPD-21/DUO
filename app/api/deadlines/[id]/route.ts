import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, text, date, oneOf, boolean } from "@/lib/server/validate";
import { updateDeadline, deleteDeadline } from "@/lib/server/repos/deadlines";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    const b = await body(request);
    exactKeys(b, ["title", "date", "who", "note", "isEstimate"]);
    const p: Parameters<typeof updateDeadline>[1] = {};
    if (b.title !== undefined) p.title = text(b.title, "title", 200);
    if (b.date !== undefined) p.date = date(b.date);
    if (b.who !== undefined)
      p.who = oneOf<"samu" | "sansu" | "both">(b.who, "who", ["samu", "sansu", "both"]);
    if (b.note !== undefined) p.note = text(b.note, "note", 2000, false);
    if (b.isEstimate !== undefined) p.isEstimate = boolean(b.isEstimate, "isEstimate");
    if (!Object.keys(p).length) throw new Error("invalid");
    const r = updateDeadline(idParam(id), p);
    if (!r) throw new HttpError(404, "missing");
    return r;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    await requireUser(request);
    guardWrites(request);
    const { id } = await params;
    if (!deleteDeadline(idParam(id))) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
