import { cookies } from "next/headers";
import { clearCookieHeader, revokeToken } from "@/lib/server/auth";
import { COOKIE_NAME } from "@/lib/server/config";
import { route } from "@/lib/server/http";
export async function POST() {
  return route(async () => {
    const jar = await cookies();
    revokeToken(jar.get(COOKIE_NAME)?.value);
    return Response.json(
      { ok: true },
      { headers: { "set-cookie": clearCookieHeader() } },
    );
  });
}
