import { body, requireUser, route } from "@/lib/server/http";
import { text } from "@/lib/server/validate";
import { partnerOf } from "@/lib/server/people";
import { createCheer, listCheers } from "@/lib/server/repos/cheers";
export async function GET() {
  return route(async () => {
    const u = await requireUser();
    return listCheers(u);
  });
}
export async function POST(req: Request) {
  return route(async () => {
    const u = await requireUser(), b = await body(req);
    const cheer = createCheer(u, partnerOf(u), text(b.message, "message", 280));
    if (!cheer) throw new Error("Inserted cheer could not be loaded");
    return cheer;
  });
}
