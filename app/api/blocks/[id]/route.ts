import type { IdParams } from "@/lib/server/validate";
import type { TimeBlockPatch } from "@/lib/types";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { deleteBlock, updateBlock } from "@/lib/server/repos/blocks";
import { boolean, classTimes, date, idParam, nullableId, oneOf, text, time } from "@/lib/server/validate";

export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    const id = idParam((await params).id);
    const input = await body(req);
    const patch: TimeBlockPatch = {};
    if (input.date !== undefined) patch.date = date(input.date);
    if (input.start !== undefined) patch.start = time(input.start, "start");
    if (input.end !== undefined) patch.end = time(input.end, "end");
    if (input.title !== undefined) patch.title = text(input.title, "title", 80);
    if (input.trackId !== undefined) patch.trackId = nullableId(input.trackId, "trackId");
    if (input.kind !== undefined) {
      patch.kind = oneOf(input.kind, "kind", ["focus", "dsa", "class", "other"] as const);
    }
    if (input.done !== undefined) patch.done = boolean(input.done, "done");
    if (patch.start !== undefined && patch.end !== undefined) classTimes(patch.start, patch.end);
    const block = updateBlock(user, id, patch);
    if (block === "times") throw new HttpError(400, "A block has to end after it starts.");
    if (!block) throw new HttpError(404, "not found");
    return block;
  });
}

export async function DELETE(_req: Request, { params }: IdParams) {
  return route(async () => {
    const user = await requireUser();
    if (!deleteBlock(user, idParam((await params).id))) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
