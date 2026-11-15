import { type NextRequest, NextResponse } from "next/server";
import {
  clientIp,
  lockoutState,
  tokenFromCookie,
  userForToken,
} from "./lib/server/auth";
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
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname,
    api = path === "/api" || path.startsWith("/api/");
  const token = tokenFromCookie(request.headers.get("cookie"));
  const user = userForToken(token);
  const state = lockoutState(clientIp(request.headers));
  if (state.locked && !user) {
    const headers = {
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
    };
    if (api) return Response.json({ error: "locked" }, { status: 403, headers });
    return new Response(unavailable, {
      status: 403,
      headers: {
        ...headers,
        "content-type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
      },
    });
  }
  if (path === "/api/login" && Number(request.headers.get("content-length") ?? 0) > 4096) {
    return Response.json({ error: "request too large" }, { status: 413 });
  }
  if (api && request.method !== "GET" && request.headers.get("x-duo") !== "1") {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const isLoginPage = path === "/login",
    isLoginApi = path === "/api/login" && request.method === "POST";
  if (isLoginPage || isLoginApi) {
    return NextResponse.next();
  }
  if (user) {
    return NextResponse.next();
  }
  if (api) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)"],
};
