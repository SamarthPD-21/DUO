import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, idParam, text, plainText, boolean, int } from "@/lib/server/validate";
import { updateNote, deleteNote } from "@/lib/server/repos/notes";
import { HttpError } from "@/lib/server/http";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["version", "title", "body", "pinned"], ["version"]);
    if (b.title === undefined && b.body === undefined && b.pinned === undefined)
      throw new Error("invalid");
    const id = idParam((await params).id);
    const version = int(b.version, "version", 1, Number.MAX_SAFE_INTEGER);
    const r = updateNote(u, id, version, {
      title: b.title === undefined ? undefined : text(b.title, "title", 120),
      body: b.body === undefined ? undefined : plainText(b.body, "body", 20000),
      pinned: b.pinned === undefined ? undefined : boolean(b.pinned, "pinned"),
    });
    if (!r) throw new HttpError(404, "missing");
    return r;
  });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return route(async () => {
    await requireUser(request, true);
    guardWrites(request);
    const u = new URL(request.url).searchParams;
    if (u.size !== 1 || !u.has("version")) throw new Error("invalid");
    const version = idParam(u.get("version") ?? "");
    const { id } = await params;
    if (!deleteNote(idParam(id), version)) throw new HttpError(404, "missing");
    return json({ ok: true });
  });
}
