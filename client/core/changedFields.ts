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
