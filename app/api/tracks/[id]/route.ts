import type { IdParams } from "@/lib/server/validate";
import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { color, idParam, text } from "@/lib/server/validate";
import { deleteTrack, updateTrack, type TrackPatch } from "@/lib/server/repos/tracks";
export async function PATCH(req: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(),
      id = idParam((await params).id),
      b = await body(req);
    const patch: TrackPatch = {};
    if (b.name !== undefined) {
      patch.name = text(b.name, "name", 80);
    }
    if (b.emoji !== undefined) {
      patch.emoji = text(b.emoji, "emoji", 16);
    }
    if (b.color !== undefined) {
      patch.color = color(b.color);
    }
    const track = updateTrack(u, id, patch);
    if (!track) throw new HttpError(404, "not found");
    return track;
  });
}
export async function DELETE(_r: Request, { params }: IdParams) {
  return route(async () => {
    const u = await requireUser(), id = idParam((await params).id);
    if (!deleteTrack(u, id)) throw new HttpError(404, "not found");
    return { ok: true };
  });
}
