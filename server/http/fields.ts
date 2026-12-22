import { invalid } from "@/server/errors";
import { safeUrl } from "@/server/links";
import { todayInZone, weekdayOf } from "@/server/time";
import type { ClockTime, IsoDate } from "@/shared/types";

/**
 * Parsers for the values callers send. Each takes the raw value and its field name, and either returns a
 * clean value or throws "invalid" naming the field.
 */
export type Parser<T = unknown> = (value: unknown, name: string) => T;

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const lengthOf = (value: string) => [...value].length;

function matching(pattern: RegExp): Parser<string> {
  return (value, name) => {
    if (typeof value !== "string" || !pattern.test(value)) throw invalid(name);
    return value;
  };
}

/** Kept exactly as written; may be empty. */
export function prose(max: number): Parser<string> {
  return (value, name) => {
    if (typeof value !== "string" || lengthOf(value) > max || CONTROL_CHARACTERS.test(value))
      throw invalid(name);
    return value;
  };
}

/** Trimmed; may be empty. */
export function optionalText(max: number): Parser<string> {
  const parse = prose(max);
  return (value, name) => parse(typeof value === "string" ? value.trim() : value, name);
}

/** Trimmed and not empty. */
export function text(max: number): Parser<string> {
  const parse = optionalText(max);
  return (value, name) => {
    const trimmed = parse(value, name);
    if (!trimmed) throw invalid(name);
    return trimmed;
  };
}

export function password(min: number, max: number): Parser<string> {
  return (value, name) => {
    if (typeof value !== "string" || value.length < min || value.length > max) throw invalid(name);
    return value;
  };
}

export function int(min: number, max: number): Parser<number> {
  return (value, name) => {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max)
      throw invalid(name);
    return value;
  };
}

export function decimal(min: number, max: number): Parser<number> {
  return (value, name) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
      throw invalid(name);
    return value;
  };
}

export const boolean: Parser<boolean> = (value, name) => {
  if (typeof value !== "boolean") throw invalid(name);
  return value;
};

export function oneOf<const T extends string | number>(...choices: readonly T[]): Parser<T> {
  return (value, name) => {
    if (!choices.includes(value as T)) throw invalid(name);
    return value as T;
  };
}

export function nullable<T>(parse: Parser<T>): Parser<T | null> {
  return (value, name) => (value === null ? null : parse(value, name));
}

export const id = int(1, Number.MAX_SAFE_INTEGER);
export const time: Parser<ClockTime> = matching(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const uuid = matching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

export const pushToken = matching(/^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$/);

export const date: Parser<IsoDate> = (value, name) => {
  const parsed = matching(/^\d{4}-\d{2}-\d{2}$/)(value, name);
  const timestamp = Date.parse(`${parsed}T00:00:00Z`);
  // Dates such as 31 February would otherwise roll into the next month.
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== parsed)
    throw invalid(name);
  return parsed;
};

/** Today or earlier: work can only be recorded once it has happened. */
export const pastDate: Parser<IsoDate> = (value, name) => {
  const parsed = date(value, name);
  if (parsed > todayInZone()) throw invalid(name);
  return parsed;
};

export const monday: Parser<IsoDate> = (value, name) => {
  const parsed = date(value, name);
  if (weekdayOf(parsed) !== 1) throw invalid(name);
  return parsed;
};

/** A web address, or an empty string for none. */
export const link: Parser<string> = (value, name) => {
  if (value === "") return "";
  const url = safeUrl(value);
  if (!url) throw invalid(name);
  return url;
};

/** A judge handle, or an empty string to disconnect it. */
export const handle = matching(/^(?:[A-Za-z0-9][A-Za-z0-9_.-]{0,39})?$/);

/** Lowercase topics. They are stored comma-separated, so the limit applies to the joined list. */
export const topics: Parser<string[]> = (value, name) => {
  if (!Array.isArray(value)) throw invalid(name);
  const list = value.map((item) => text(200)(item, name).toLowerCase());
  const repeated = new Set(list).size !== list.length;
  if (repeated || list.some((topic) => topic.includes(",")) || lengthOf(list.join(",")) > 200)
    throw invalid(name);
  return list;
};

/** A record id from a URL. */
export function idParam(value: string | null, name = "id"): number {
  if (value === null || !/^[1-9]\d{0,15}$/.test(value)) throw invalid(name);
  return id(Number(value), name);
}

/** Where the next page of a list starts, if the caller asked for one. */
export function cursor(query: URLSearchParams): number | undefined {
  return query.has("before") ? idParam(query.get("before"), "before") : undefined;
}
