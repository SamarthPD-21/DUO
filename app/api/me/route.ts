import { requireUser, route } from "@/lib/server/http";
import { meFor } from "@/lib/server/auth";
export async function GET(request: Request) {
  return route(async () => meFor(await requireUser(request)));
}
