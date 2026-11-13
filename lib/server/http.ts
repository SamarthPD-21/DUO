import { ValidationError } from "./validate";
import { meFor } from "./auth";
import type { UserId } from "../types";
import { HttpError } from "./errors";
export { HttpError } from "./errors";
export { requireUser } from "./auth";
export const userMe = (id: UserId) => meFor(id);
export function json(
  data: unknown,
  status = 200,
  headers?: HeadersInit,
): Response {
  return Response.json(data, { status, headers });
}
export function fail(error: string, status = 400): Response {
  return json({ error }, status);
}
export async function body(request: Request): Promise<Record<string, unknown>> {
  try {
    const value = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error();
    }
    return value as Record<string, unknown>;
  } catch {
    throw new ValidationError("Invalid JSON body");
  }
}
export async function route<T>(fn: () => Promise<T> | T): Promise<Response> {
  try {
    const value = await fn();
    return value instanceof Response ? value : json(value);
  } catch (e) {
    if (e instanceof HttpError) {
      return fail(e.message, e.status);
    }
    if (e instanceof ValidationError) {
      return fail(e.message, 400);
    }
    console.error(e);
    return fail("internal server error", 500);
  }
}
