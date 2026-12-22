function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  return a === b;
}

/**
 * Fields of `draft` that differ from `base`, the record as it was when the editor opened.
 * Editors send only these, so a save never overwrites fields changed elsewhere in the meantime.
 */
export function changedFields<T extends object>(base: T, draft: T): Partial<T> {
  const patch: Partial<T> = {};
  for (const key of Object.keys(draft) as (keyof T)[]) {
    if (!same(base[key], draft[key])) patch[key] = draft[key];
  }
  return patch;
}

/** A copy with the named text fields trimmed. Fields a partial draft leaves out stay out. */
export function trimmed<T extends object>(draft: T, keys: (keyof T)[]): T {
  const copy = { ...draft };
  for (const key of keys) {
    const value = copy[key];
    if (typeof value === "string") copy[key] = value.trim() as T[keyof T];
  }
  return copy;
}
