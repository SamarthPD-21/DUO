import { AppError, invalid } from "@/server/errors";

export const BODY_LIMIT = 128 * 1024;
export type Body = Record<string, unknown>;

async function readBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.byteLength;
    if (total > BODY_LIMIT) throw new AppError("too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Reads a JSON object, refusing other media types, oversized bodies and malformed text. */
export async function readBody(request: Request): Promise<Body> {
  const type = request.headers.get("content-type")?.trim() ?? "";
  if (!/^application\/json(?:;[ \t]*charset=utf-8)?$/i.test(type)) throw new AppError("media");
  if (Number(request.headers.get("content-length")) > BODY_LIMIT) throw new AppError("too_large");
  if (!request.body) throw invalid("JSON body");

  const bytes = await readBytes(request.body);
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw invalid("JSON body");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid("JSON body");
  return value as Body;
}

/** Origins allowed to write: DUO_ORIGIN (comma-separated) if set, otherwise the address the request came to. */
function allowedOrigins(request: Request): string[] {
  const origins = (process.env.DUO_ORIGIN ?? "").split(",").flatMap((value) => {
    // A malformed entry is ignored rather than locking every write.
    const url = URL.parse(value.trim());
    return url && /^https?:$/.test(url.protocol) ? [url.origin] : [];
  });
  return origins.length > 0 ? origins : [new URL(request.url).origin];
}

/** Cross-site request protection: every write must come from the app itself. */
export function guardWrites(request: Request): void {
  const header = (name: string) => request.headers.get(name);
  const origin = header("origin");
  const site = header("sec-fetch-site");
  const mode = header("sec-fetch-mode");
  const trusted =
    header("x-duo") === "1" &&
    origin !== null &&
    allowedOrigins(request).includes(origin) &&
    (!site || site === "same-origin") &&
    (!mode || mode === "cors" || mode === "same-origin");
  if (!trusted) throw new AppError("forbidden");
}
