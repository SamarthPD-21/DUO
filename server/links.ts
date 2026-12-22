const MAX_LINK_LENGTH = 400;

/** An ordinary web address, or null for anything that is not safe to open. */
export function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || /\s/.test(value) || [...value].length > MAX_LINK_LENGTH) return null;
  if (!/^https?:\/\//i.test(value)) return null;
  const url = URL.parse(value);
  return url && !url.username && !url.password ? value : null;
}
