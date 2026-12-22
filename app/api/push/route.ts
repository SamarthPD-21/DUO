import { body, guardWrites, requireUser, route, json } from "@/lib/server/http";
import { exactKeys } from "@/lib/server/validate";
import { tokenFromCookie } from "@/lib/server/auth";
import { addPushToken, pushToken, removePushToken, sessionHash } from "@/lib/server/repos/push";

/** Registers this phone for cheer notifications. */
export async function PUT(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["token"], ["token"]);
    // requireUser already proved this cookie names a live session.
    addPushToken(u, pushToken(b.token), sessionHash(tokenFromCookie(request.headers.get("cookie"))!));
    return json({ ok: true });
  });
}

export async function DELETE(request: Request) {
  return route(async () => {
    const u = await requireUser(request);
    guardWrites(request);
    const b = await body(request);
    exactKeys(b, ["token"], ["token"]);
    removePushToken(u, pushToken(b.token));
    return json({ ok: true });
  });
}
