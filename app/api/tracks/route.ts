import { body, HttpError, requireUser, route } from "@/lib/server/http";
import { color, text } from "@/lib/server/validate";
import { createTrack, listTracks } from "@/lib/server/repos/tracks";
export async function GET() {
  return route(async () => {
    const u = await requireUser();
    return listTracks(u);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(), b = await body(req);
    const name = text(b.name, "name", 80),
      emoji = text(b.emoji, "emoji", 16),
      c = color(b.color);
    const track = createTrack(u, { name, emoji, color: c });
    if (!track) throw new HttpError(500, "internal server error");
    return track;
  });
}
