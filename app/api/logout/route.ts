import { expiredCookie, revokeSession, tokenFromRequest } from "@/server/auth/sessions";
import { action, json } from "@/server/http/handlers";

export const POST = action({}, ({ request }) => {
  revokeSession(tokenFromRequest(request));
  return json({ ok: true }, 200, { "Set-Cookie": expiredCookie() });
});
