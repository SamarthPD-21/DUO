import { requireUser, route, userMe } from "@/lib/server/http";
export async function GET() {
  return route(async () => userMe(await requireUser()));
}
