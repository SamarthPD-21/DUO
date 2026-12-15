import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys, text } from "@/lib/server/validate";
import { listTracks, createTrack } from "@/lib/server/repos/tracks";
export async function GET(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    return listTracks(u);
  });
}
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["name"], ["name"]);
    return json(createTrack(u, text(b.name, "name", 80)), 201);
  });
}
