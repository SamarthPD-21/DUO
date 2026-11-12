import { cookies } from "next/headers";
import { COOKIE_NAME } from "@/lib/server/config";
import { revokeToken } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
export async function POST() {
  return route(async () => {
    const jar = await cookies();
    revokeToken(jar.get(COOKIE_NAME)?.value);
    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "content-type": "application/json",
        "set-cookie":
          `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${
            process.env.NODE_ENV === "production" ? "; Secure" : ""
          }`,
      },
    });
  });
}
