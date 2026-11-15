import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { idParam, oneOf, text, time, weekday } from "@/lib/server/validate";
import { deleteClass, updateClass, type ClassPatch } from "@/lib/server/repos/classes";

export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    await requireUser();
    const id = idParam((await params).id);
    const input = await body(req);
    const patch: ClassPatch = {};
    if (input.title !== undefined) patch.title = text(input.title, "title", 80);
    if (input.weekday !== undefined) patch.weekday = weekday(input.weekday);
    if (input.start !== undefined) patch.start = time(input.start, "start");
    if (input.end !== undefined) patch.end = time(input.end, "end");
    if (input.location !== undefined) patch.location = text(input.location, "location", 80, false);
    if (input.who !== undefined) patch.who = oneOf(input.who, "who", ["samu", "sansu", "both"] as const);
    if (input.note !== undefined) patch.note = text(input.note, "note", 500, false);
    // Checked inside the write transaction, so two people editing one class cannot slip past it.
    const slot = updateClass(id, patch);
    if (slot === "times") throw new HttpError(400, "A class has to end after it starts.");
    if (!slot) throw new HttpError(404, "not found");
    return slot;
  });
}

export async function DELETE(_req: Request, { params }: IdParams) {
  return route(async () => {
    await requireUser();
    if (!deleteClass(idParam((await params).id))) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
