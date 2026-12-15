import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { cursor, exactKeys, text } from "@/lib/server/validate";
import { listCheers, createCheer } from "@/lib/server/repos/cheers";
export async function GET(request: Request) {
  return route(async () => {
    const u = await requireUser(request, true);
    return listCheers(u, cursor(request));
  });
}
export async function POST(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["message"], ["message"]);
    return json(createCheer(u, text(b.message, "message", 280)), 201);
  });
}
