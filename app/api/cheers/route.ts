import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { cursor, exactKeys, text } from "@/lib/server/validate";
import { listCheers, createCheer } from "@/lib/server/repos/cheers";
import { sendPush } from "@/lib/server/repos/push";
import { PEOPLE } from "@/lib/server/people";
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
    const cheer = createCheer(u, text(b.message, "message", 280));
    void sendPush(cheer.toUser, `${PEOPLE[u].nickname} 💛`, cheer.message, { kind: "cheer" });
    return json(cheer, 201);
  });
}
