import { body, guardWrites, json, route, requireUser } from "@/lib/server/http";
import { exactKeys } from "@/lib/server/validate";
import { revokeToken, clearCookieHeader, tokenFromCookie } from "@/lib/server/auth";
export async function POST(request: Request) {
  return route(async () => {
    await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, []);
    revokeToken(tokenFromCookie(request.headers.get("cookie")));
    const r = json({ ok: true });
    r.headers.set("Set-Cookie", clearCookieHeader());
    return r;
  });
}
