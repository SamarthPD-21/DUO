import { ValidationError } from "./validate";
import { meFor } from "./auth";
import type { UserId } from "../types";
import { FieldConflict, FocusConflict, HttpError, NoteConflict } from "./errors";
export { HttpError } from "./errors";
export { requireUser } from "./auth";
export const BODY_LIMIT = 128 * 1024;
export const userMe = (id: UserId) => meFor(id);

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  const merged = new Headers(headers);
  merged.set("Cache-Control", "private, no-store");
  merged.set("X-Content-Type-Options", "nosniff");
  return Response.json(data, { status, headers: merged });
}
export function fail(error: string, status = 400): Response {
  return json({ error }, status);
}

export async function body(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type")?.trim();
  if (!contentType || !/^application\/json(?:;[ \t]*charset=(?:utf-8|UTF-8))?$/i.test(contentType))
    throw new HttpError(415, "media");
  const length = request.headers.get("content-length");
  if (length && Number(length) > BODY_LIMIT) throw new HttpError(413, "too_large");
  if (!request.body) throw new ValidationError("Invalid JSON body");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > BODY_LIMIT) {
        await reader.cancel();
        throw new HttpError(413, "too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ValidationError("Invalid JSON body");
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ValidationError("Invalid JSON body");
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ValidationError("Invalid JSON body");
  if (request.method === "PATCH" && !Object.keys(value).length)
    throw new ValidationError("Invalid patch");
  return value as Record<string, unknown>;
}

export async function route<T>(fn: () => Promise<T> | T): Promise<Response> {
  try {
    const value = await fn();
    return value instanceof Response ? value : json(value);
  } catch (e) {
    if (e instanceof HttpError) {
      if (e.message === "locked") return json({ error: "locked" }, 403);
      if (e.message === "switched") return json({ error: "switched" }, 409);
      if (e instanceof FocusConflict) return json({ error: "conflict", focus: e.focus }, 409);
      if (e instanceof NoteConflict) return json({ error: "conflict", note: e.note }, 409);
      if (e instanceof FieldConflict) return json({ error: "conflict", field: e.field }, 409);
      const codes: Record<number, string> = {
        401: "unauthorized",
        403: "forbidden",
        404: "missing",
        409: "conflict",
        413: "too_large",
        415: "media",
        429: "limited",
        503: "unavailable",
      };
      return json({ error: codes[e.status] ?? "invalid" }, e.status);
    }
    if (e instanceof ValidationError) {
      return json({ error: "invalid", field: e.message.replace("Invalid ", "") }, 400);
    }
    if (e instanceof Error && e.message === "missing") return json({ error: "missing" }, 404);
    if (e instanceof Error && e.message === "conflict") return json({ error: "conflict" }, 409);
    if (e instanceof Error && e.message.includes("UNIQUE constraint failed"))
      return json({ error: "conflict" }, 409);
    if (
      e instanceof Error &&
      /database|schema|SQLITE_BUSY|no such table|timezone mismatch/i.test(e.message)
    )
      return json({ error: "unavailable" }, 503);
    if (e instanceof Error && e.message === "invalid") return json({ error: "invalid" }, 400);

    return json({ error: "internal" }, 500);
  }
}

/** Origins allowed to write: DUO_ORIGIN (comma-separated) if set, otherwise the address the request came to. */
function allowedOrigins(request: Request): string[] {
  const configured = (process.env.DUO_ORIGIN ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const origins: string[] = [];
  for (const value of configured) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") origins.push(parsed.origin);
    } catch {
      // Ignore a malformed entry rather than locking every write.
    }
  }
  if (origins.length > 0) return origins;
  return [new URL(request.url).origin];
}

export function guardWrites(request: Request): void {
  if (request.headers.get("x-duo") !== "1") throw new HttpError(403, "forbidden");
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins(request).includes(origin)) throw new HttpError(403, "forbidden");
  const mode = request.headers.get("sec-fetch-mode");
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") throw new HttpError(403, "forbidden");
  if (mode && mode !== "cors" && mode !== "same-origin") throw new HttpError(403, "forbidden");
}
