export class ValidationError extends Error {
}
export type IdParams = { params: Promise<{ id: string }> };
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ValidationError("Expected an object");
  }
  return value as Record<string, unknown>;
}
export function text(
  value: unknown,
  name: string,
  max: number,
  required = true,
): string {
  if (value === undefined && !required) {
    return "";
  }
  if (
    typeof value !== "string" || (required && !value.trim()) ||
    value.length > max
  ) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value;
}
export function date(value: unknown, name = "date"): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ValidationError(`Invalid ${name}`);
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new ValidationError(`Invalid ${name}`);
  }
  if (y < 2020 || y > 2100) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value;
}
export function idParam(value: string): number {
  if (!/^[1-9]\d{0,15}$/.test(value)) throw new ValidationError("Invalid id");
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw new ValidationError("Invalid id");
  return id;
}
export function int(
  value: unknown,
  name: string,
  min: number,
  max: number,
  fallback?: number,
): number {
  if (value === undefined && fallback !== undefined) {
    return fallback;
  }
  if (
    !Number.isInteger(value) || (value as number) < min ||
    (value as number) > max
  ) {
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
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return int(value, name, 1, Number.MAX_SAFE_INTEGER);
}
export function priority(value: unknown, fallback = 2): 1 | 2 | 3 {
  const parsed = int(value, "priority", 1, 3, fallback);
  if (parsed === 1 || parsed === 2 || parsed === 3) return parsed;
  throw new ValidationError("Invalid priority");
}
export function oneOf<T extends string>(
  value: unknown,
  name: string,
  values: readonly T[],
): T {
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
export function numberRange(
  value: unknown,
  name: string,
  min: number,
  max: number,
): number {
  if (
    typeof value !== "number" || !Number.isFinite(value) || value < min ||
    value > max
  ) {
    throw new ValidationError(`Invalid ${name}`);
  }
  return value;
}
