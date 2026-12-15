import { type NextRequest, NextResponse } from "next/server";
import { globalLockUntil, tokenFromCookie, userForToken } from "./lib/server/auth";
const unavailable = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Unavailable</title>
    <style>
      html,body{height:100%;margin:0;background:#111;color:#eee;font:16px system-ui}
      body{display:grid;place-items:center}
      main{font-size:1.25rem}
    </style>
  </head>
  <body><main>🔒 This site is unavailable.</main></body>
</html>`;

import { guardWrites, json, HttpError, BODY_LIMIT } from "./lib/server/http";
export function proxy(request: NextRequest) {
  try {
    const response = dispatch(request);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return json({ error: "forbidden" }, 403);
    return json({ error: "unavailable" }, 503);
  }
}
function dispatch(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const api = path === "/api" || path.startsWith("/api/");
  const user = userForToken(tokenFromCookie(request.headers.get("cookie")));
  if (!user && globalLockUntil()) {
    if (api) return json({ error: "locked" }, 403);
    return new Response(unavailable, {
      status: 403,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        "X-Frame-Options": "DENY",
      },
    });
  }
  if (api) {
    if (!user && !(path === "/api/login" && request.method === "POST"))
      return json({ error: "unauthorized" }, 401);
    if (!["GET", "HEAD"].includes(request.method)) {
      guardWrites(request);
      if (Number(request.headers.get("content-length")) > BODY_LIMIT)
        return json({ error: "too_large" }, 413);
    }
    return NextResponse.next();
  }
  const redirects: Record<string, string> = {
    "/dsa": "/practice",
    "/plan": "/week",
    "/shared": "/week",
    "/goals": "/week",
    "/deadlines": "/week",
    "/duo": "/",
  };
  const destination = user
    ? path === "/login"
      ? "/"
      : redirects[path]
    : path === "/login"
      ? null
      : "/login";
  if (!destination) return NextResponse.next();
  return NextResponse.redirect(new URL(destination, request.url), user && path !== "/login" ? 308 : 307);
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)"],
};
