import {
  clearFailures,
  clientIp,
  cookieHeader,
  createSession,
  lockoutState,
  passwordStatus,
  recordFailure,
  verifyPassword,
} from "@/lib/server/auth";
import { body, json, route } from "@/lib/server/http";
import { meFor } from "@/lib/server/auth";
export async function POST(request: Request) {
  return route(async () => {
    const ip = clientIp(request.headers);
    if (lockoutState(ip).locked) {
      return json({ error: "locked" }, 403);
    }
    if (passwordStatus() === "missing") {
      return json({ error: "not configured — run npm run setup" }, 503);
    }
    const data = await body(request);
    if (typeof data.password !== "string" || data.password.length > 1024) {
      return json({ error: "Invalid password" }, 400);
    }
    if (lockoutState(ip).locked) {
      return json({ error: "locked" }, 403);
    }
    const user = await verifyPassword(data.password);
    if (!user) {
      const state = recordFailure(ip);
      return json(
        { error: state.locked ? "locked" : "invalid password" },
        state.locked ? 403 : 401,
      );
    }
    clearFailures(ip);
    const session = createSession(user);
    return json({ user: meFor(user) }, 200, {
      "set-cookie": cookieHeader(session.token),
    });
  });
}
