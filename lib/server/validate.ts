import { todayInTz } from "./time";
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}
export type IdParams = { params: Promise<{ id: string }> };
export function text(value: unknown, name: string, max: number, required = true): string {
  if (value === undefined && !required) {
    return "";
  }
  if (typeof value !== "string") {
    throw new ValidationError(`Invalid ${name}`);
  }
  const trimmed = value.trim();
  if (
    (required && !trimmed) ||
    [...trimmed].length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(trimmed)
  ) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return trimmed;
}
export function plainText(value: unknown, name: string, max: number, fallback = ""): string {
  if (value === undefined) return fallback;
  if (
    typeof value !== "string" ||
    [...value].length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
  ) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value;
}
export function password(value: unknown, name: string, min: number, max: number): string {
  if (typeof value !== "string") throw new ValidationError(`Invalid ${name}`);
  const length = value.length;
  if (length < min || length > max) throw new ValidationError(`Invalid ${name}`);
  return value;
}
export function uuidV4(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  )
    throw new ValidationError("Invalid requestId");
  return value;
}
export function time(value: unknown, name: string): string {
  if (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value;
}
export function classTimes(startValue: unknown, endValue: unknown): { start: string; end: string } {
  const start = time(startValue, "start");
  const end = time(endValue, "end");
  if (start >= end) throw new ValidationError("Invalid class time range");
  return { start, end };
}
export function weekday(value: unknown): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  return int(value, "weekday", 1, 7) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}
export function date(value: unknown, name = "date"): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ValidationError(`Invalid ${name}`);
  }
  const timestamp = Date.parse(value + "T00:00:00Z");
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value)
    throw new ValidationError("Invalid " + name);
  return value;
}
export function pastDate(
  value: unknown,
  name = "date",
  now = Date.now(),
  timeZone = process.env.DUO_TZ || "Asia/Kolkata",
): string {
  const parsed = date(value, name);
  const today = todayInTz(new Date(now), timeZone);
  if (parsed > today) throw new ValidationError(`Invalid ${name}`);
  return parsed;
}
export function idParam(value: string): number {
  if (!/^[1-9]\d{0,15}$/.test(value)) throw new ValidationError("Invalid id");
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw new ValidationError("Invalid id");
  return id;
}
export function int(value: unknown, name: string, min: number, max: number, fallback?: number): number {
  if (value === undefined && fallback !== undefined) {
    return fallback;
  }
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value as number;
}
export function color(value: unknown): string {
  if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new ValidationError("Invalid color");
  }
  return value;
}
export function nullableId(value: unknown, name: string): number | null {
  if (value === undefined || value === null) {
    return null;
  }
  return int(value, name, 1, Number.MAX_SAFE_INTEGER);
}
export function priority(value: unknown, fallback = 2): 1 | 2 | 3 {
  const parsed = int(value, "priority", 1, 3, fallback);
  if (parsed === 1 || parsed === 2 || parsed === 3) return parsed;
  throw new ValidationError("Invalid priority");
}
export function oneOf<T extends string>(value: unknown, name: string, values: readonly T[]): T {
  if (typeof value !== "string" || !values.includes(value as T)) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value as T;
}
export function boolean(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value;
}
export function numberRange(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value;
}

export function exactKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[] = [],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new ValidationError(`Invalid ${key}`);
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) throw new ValidationError(`Invalid ${key}`);
  }
  for (const key of required) {
    if (value[key] === undefined) throw new ValidationError(`Invalid ${key}`);
  }
}
export function utf16Length(value: string): number {
  return value.length;
}
export function monday(value: unknown): string {
  const parsed = date(value, "from");
  const day = new Date(`${parsed}T12:00:00Z`).getUTCDay();
  if (day !== 1) throw new ValidationError("Invalid from");
  return parsed;
}
export function contestId(value: string): string {
  if (!value || [...value].length > 100 || /[\p{Cc}\s]/u.test(value))
    throw new ValidationError("Invalid contest id");
  return value;
}
export function url(value: unknown): string | null {
  if (value === "") return null;
  if (
    typeof value !== "string" ||
    !/^https?:\/\//i.test(value) ||
    /\s/.test(value) ||
    [...value].length > 400
  )
    throw new ValidationError("Invalid url");
  try {
    const u = new URL(value);
    if ((u.protocol !== "http:" && u.protocol !== "https:") || u.username || u.password)
      throw new ValidationError("Invalid url");
    return value;
  } catch {
    throw new ValidationError("Invalid url");
  }
}
export function safeUrl(value: unknown) {
  try {
    return url(value);
  } catch {
    return null;
  }
}
export function parseTopics(value: unknown): string[] {
  if (!Array.isArray(value)) throw new ValidationError("Invalid topics");
  const topics = value.map((item) => text(item, "topics", 200).toLowerCase());
  if (
    new Set(topics).size !== topics.length ||
    topics.some((t) => t.includes(",")) ||
    [...topics.join(",")].length > 200
  )
    throw new ValidationError("Invalid topics");
  return topics;
}
export function cursor(request: Request) {
  const query = new URL(request.url).searchParams;
  if (!query.size) return undefined;
  if (query.size !== 1) throw new ValidationError("Invalid before");
  return idParam(query.get("before") ?? "");
}
