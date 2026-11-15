import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, json, requireUser, route } from "@/lib/server/http";
import { boolean, idParam, int, plainText, text } from "@/lib/server/validate";
import { deleteNote, updateNote } from "@/lib/server/repos/notes";

export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    const id = idParam((await params).id);
    const input = await body(req);
    const version = int(input.version, "version", 1, Number.MAX_SAFE_INTEGER);
    const patch: { title?: string; body?: string; pinned?: boolean } = {};
    if (input.title !== undefined) patch.title = text(input.title, "title", 120);
    if (input.body !== undefined) patch.body = plainText(input.body, "body", 20000);
    if (input.pinned !== undefined) patch.pinned = boolean(input.pinned, "pinned");
    const result = updateNote(id, user, version, patch);
    if (!result) throw new HttpError(404, "not found");
    if (result.conflict) return json({ error: "This note changed since you opened it.", note: result.note }, 409);
    return result.note;
  });
}

export async function DELETE(_req: Request, { params }: IdParams) {
  return route(async () => {
    await requireUser();
    if (!deleteNote(idParam((await params).id))) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
