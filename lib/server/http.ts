import { cookies } from "next/headers";
import { COOKIE_NAME } from "./config";
import { meFor, userForToken } from "./auth";
import type { UserId } from "../types";
import { ValidationError } from "./validate";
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
export async function currentUser(): Promise<UserId | null> {
  const jar = await cookies();
  return userForToken(jar.get(COOKIE_NAME)?.value);
}
export async function requireUser(): Promise<UserId> {
  const user = await currentUser();
  if (!user) {
    throw new HttpError(401, "unauthorized");
  }
  return user;
}
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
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
export const userMe = (id: UserId) => meFor(id);
