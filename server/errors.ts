import type { Failure } from "@/shared/types";

export type ErrorCode = Failure["error"];
type Details = Omit<Failure, "error">;

/**
 * Any failure a caller is meant to see. Details are sent along with the code,
 * e.g. the field responsible or the record already stored.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly details: Details;

  constructor(code: ErrorCode, details: Details = {}, options?: ErrorOptions) {
    super(code, options);
    this.name = "AppError";
    this.code = code;
    this.details = details;
  }
}

export const invalid = (field: string) => new AppError("invalid", { field });

/** SQLite result codes: https://sqlite.org/rescode.html */
const BUSY = 5;
const LOCKED = 6;
const UNIQUE_CODES = [1555, 2067];

/** Turns anything thrown into an AppError. Unexpected failures become "internal" and keep their cause. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const errcode = (error as { errcode?: unknown } | null)?.errcode;
  if (typeof errcode === "number") {
    if (UNIQUE_CODES.includes(errcode)) return new AppError("conflict", {}, { cause: error });
    if ([BUSY, LOCKED].includes(errcode & 0xff)) return new AppError("unavailable", {}, { cause: error });
  }
  return new AppError("internal", {}, { cause: error });
}
