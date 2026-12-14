import { cookies } from "next/headers";
import { requireUser } from "@/lib/server/auth";
import { COOKIE_NAME } from "@/lib/server/config";
import { body, json, route } from "@/lib/server/http";
import { changePassword } from "@/lib/server/passwords";

export async function PUT(request: Request) {
  return route(async () => {
    const user = await requireUser();
    const token = (await cookies()).get(COOKIE_NAME)?.value ?? "";
    const input = await body(request);
    const result = await changePassword(user, token, input.current, input.next);
    if (!result.ok) return json({ error: result.error }, result.status);
    return { ok: true };
  });
}
