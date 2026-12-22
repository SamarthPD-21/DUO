import { type NextRequest, NextResponse } from "next/server";
import { lockedUntil } from "@/server/auth/lockout";
import { tokenFromRequest, userForToken } from "@/server/auth/sessions";
import { AppError } from "@/server/errors";
import { failure } from "@/server/http/handlers";
import { BODY_LIMIT, guardWrites } from "@/server/http/request";

/** Addresses from earlier versions, kept so old bookmarks still open. */
const MOVED: Record<string, string> = {
  "/dsa": "/practice",
  "/plan": "/week",
  "/shared": "/week",
  "/goals": "/week",
  "/deadlines": "/week",
  "/duo": "/",
};

const CLOSED_PAGE = `<!doctype html>
<html lang="en">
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

const isApi = (path: string) => path === "/api" || path.startsWith("/api/");

/** Every request passes through here before any page or API route runs. */
export function proxy(request: NextRequest): Response {
  let response: Response;
  try {
    response = isApi(request.nextUrl.pathname) ? checkApi(request) : openPage(request);
  } catch (error) {
    response = refuse(request, error);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function refuse(request: NextRequest, error: unknown): Response {
  const response = failure(error);
  if (isApi(request.nextUrl.pathname)) return response;
  return new Response(CLOSED_PAGE, {
    status: response.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      "X-Frame-Options": "DENY",
    },
  });
}

/** The person signed in, or null for a visitor. Visitors see nothing at all while sign-ins are locked. */
function identify(request: NextRequest) {
  const user = userForToken(tokenFromRequest(request));
  if (!user && lockedUntil()) throw new AppError("locked");
  return user;
}

function checkApi(request: NextRequest): Response {
  const signingIn = request.nextUrl.pathname === "/api/login" && request.method === "POST";
  if (!identify(request) && !signingIn) throw new AppError("unauthorized");
  if (!["GET", "HEAD"].includes(request.method)) {
    guardWrites(request);
    if (Number(request.headers.get("content-length")) > BODY_LIMIT) throw new AppError("too_large");
  }
  return NextResponse.next();
}

function openPage(request: NextRequest): Response {
  const path = request.nextUrl.pathname;
  const go = (to: string, status: 307 | 308) => NextResponse.redirect(new URL(to, request.url), status);
  if (!identify(request)) return path === "/login" ? NextResponse.next() : go("/login", 307);
  if (path === "/login") return go("/", 307);
  return MOVED[path] ? go(MOVED[path], 308) : NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)"],
};
