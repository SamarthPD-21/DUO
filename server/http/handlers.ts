import { requireUser } from "@/server/auth/identity";
import { AppError, invalid, toAppError, type ErrorCode } from "@/server/errors";
import type { UserId } from "@/shared/types";
import { guardWrites, readBody, type Body } from "./request";
import { idParam, type Parser } from "./fields";

const STATUS: Record<ErrorCode, number> = {
  invalid: 400,
  unauthorized: 401,
  forbidden: 403,
  locked: 403,
  missing: 404,
  conflict: 409,
  switched: 409,
  too_large: 413,
  media: 415,
  limited: 429,
  internal: 500,
  unavailable: 503,
};

/**
 * Every API route is one of these: `read`, `create`, `update`, `patch`, `remove` or `action`. They sign the caller
 * in, guard writes, reject unknown fields, parse the known ones and turn failures into responses, so a
 * route file only says which fields it takes and which function does the work.
 */

export type Fields = Record<string, Parser>;
export type Parsed<F extends Fields> = { [K in keyof F]: ReturnType<F[K]> };

type Params = Record<string, string>;
type RouteContext = { params: Promise<Params> };
type Caller = { user: UserId; request: Request; params: Params; query: URLSearchParams };
type Editor = Caller & { id: number };
type Result<T> = T | Promise<T>;
type RouteHandler = (request: Request, context: RouteContext) => Promise<Response>;

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  const merged = new Headers(headers);
  merged.set("Cache-Control", "private, no-store");
  merged.set("X-Content-Type-Options", "nosniff");
  return Response.json(data, { status, headers: merged });
}

export function failure(error: unknown): Response {
  const known = toAppError(error);
  // The caller only learns that something broke; the reason has to be in the server log.
  const status = STATUS[known.code];
  if (status >= 500) console.error("Request failed:", known.cause ?? known);
  return json({ error: known.code, ...known.details }, status);
}

/** Runs a handler and turns its value or failure into a response. */
export async function respond(run: () => Result<unknown>): Promise<Response> {
  try {
    const value = await run();
    return value instanceof Response ? value : json(value);
  } catch (error) {
    return failure(error);
  }
}

function rejectUnknown(body: Body, fields: Fields) {
  for (const key of Object.keys(body)) if (!Object.hasOwn(fields, key)) throw invalid(key);
}

/** Parses a body in which every field is required. */
export function parseAll<F extends Fields>(body: Body, fields: F): Parsed<F> {
  rejectUnknown(body, fields);
  const parsed: Body = {};
  for (const [name, parse] of Object.entries(fields)) {
    if (body[name] === undefined) throw invalid(name);
    parsed[name] = parse(body[name], name);
  }
  return parsed as Parsed<F>;
}

/** Parses a body holding any of the fields, but at least one. */
export function parseSome<F extends Fields>(body: Body, fields: F): Partial<Parsed<F>> {
  rejectUnknown(body, fields);
  const parsed: Body = {};
  for (const [name, parse] of Object.entries(fields)) {
    if (body[name] !== undefined) parsed[name] = parse(body[name], name);
  }
  if (Object.keys(parsed).length === 0) throw invalid("patch");
  return parsed as Partial<Parsed<F>>;
}

function found<T>(value: T | null | undefined | false): T {
  if (value === null || value === undefined || value === false) throw new AppError("missing");
  return value;
}

/** Refuses unknown or repeated query parameters. */
function readQuery(request: Request, allowed: readonly string[]): URLSearchParams {
  const query = new URL(request.url).searchParams;
  const names = [...query.keys()];
  const unexpected = names.find((name, i) => !allowed.includes(name) || names.indexOf(name) !== i);
  if (unexpected !== undefined) throw invalid(unexpected);
  return query;
}

async function identify(request: Request, context: RouteContext, query: readonly string[]): Promise<Caller> {
  const user = requireUser(request);
  return { user, request, params: await context.params, query: readQuery(request, query) };
}

async function identifyWriter(request: Request, context: RouteContext, query: readonly string[] = []) {
  const caller = await identify(request, context, query);
  guardWrites(request);
  return caller;
}

/** GET. `query` lists the parameters it accepts. */
export function read(run: (caller: Caller) => Result<unknown>, query: readonly string[] = []): RouteHandler {
  return (request, context) => respond(async () => run(await identify(request, context, query)));
}

/** POST that stores something new. Answers 201, or "missing" when a linked record is not there. */
export function create<F extends Fields>(
  fields: F,
  run: (caller: Caller, input: Parsed<F>) => Result<unknown>,
): RouteHandler {
  return (request, context) =>
    respond(async () => {
      const caller = await identifyWriter(request, context);
      const value = found(await run(caller, parseAll(await readBody(request), fields)));
      return value instanceof Response ? value : json(value, 201);
    });
}

/** PATCH with any of the fields, for things not found by id. */
export function patch<F extends Fields>(
  fields: F,
  run: (caller: Caller, changes: Partial<Parsed<F>>) => Result<unknown>,
): RouteHandler {
  return (request, context) =>
    respond(async () => {
      const caller = await identifyWriter(request, context);
      return found(await run(caller, parseSome(await readBody(request), fields)));
    });
}

/** PATCH /:id with any of the fields. */
export function update<F extends Fields>(
  fields: F,
  run: (editor: Editor, changes: Partial<Parsed<F>>) => Result<unknown>,
): RouteHandler {
  return patch(fields, (caller, changes) => run({ ...caller, id: idParam(caller.params.id) }, changes));
}

/** DELETE /:id. */
export function remove(
  run: (editor: Editor) => Result<boolean>,
  query: readonly string[] = [],
): RouteHandler {
  return (request, context) =>
    respond(async () => {
      const caller = await identifyWriter(request, context, query);
      found(await run({ ...caller, id: idParam(caller.params.id) }));
      return { ok: true };
    });
}

/** Any other write, with every field required. Answers `{ ok: true }` unless it returns something. */
export function action<F extends Fields>(
  fields: F,
  run: (caller: Caller, input: Parsed<F>) => Result<unknown>,
): RouteHandler {
  return (request, context) =>
    respond(async () => {
      const caller = await identifyWriter(request, context);
      const value = await run(caller, parseAll(await readBody(request), fields));
      return value === undefined ? { ok: true } : found(value);
    });
}
