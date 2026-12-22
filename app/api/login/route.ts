import { signIn } from "@/server/auth/sign-in";
import { lockedUntil } from "@/server/auth/lockout";
import { sessionCookie, tokenFromRequest, userForToken } from "@/server/auth/sessions";
import { AppError, invalid } from "@/server/errors";
import { password } from "@/server/http/fields";
import { json, parseAll, respond } from "@/server/http/handlers";
import { guardWrites, readBody } from "@/server/http/request";

/** The only route open to someone who is not signed in. */
export function POST(request: Request) {
  return respond(async () => {
    if (userForToken(tokenFromRequest(request))) throw new AppError("conflict");
    if (lockedUntil()) throw new AppError("locked");
    guardWrites(request);
    if (new URL(request.url).search) throw invalid("query");
    const input = parseAll(await readBody(request), { password: password(1, 1024) });
    const { me, token } = await signIn(input.password);
    return json(me, 200, { "Set-Cookie": sessionCookie(token) });
  });
}
