/**
 * Session storage that admits failure. A write the browser refuses is kept in
 * memory for this page only, and `storageIsVolatile()` reports it so the UI can
 * say the value will not survive a reload instead of pretending it will.
 */

/** Values held only in memory; null marks a removal the browser refused. */
const memory = new Map<string, string | null>();

export function readStored(key: string): string | null {
  if (typeof window === "undefined") return null;
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns false when the browser refused the write; the value is then kept in memory only. */
export function writeStored(key: string, value: string | null): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
    memory.delete(key);
    return true;
  } catch {
    memory.set(key, value);
    return false;
  }
}

/** True while any of the given keys holds a value the browser would lose on reload. */
export function storageIsVolatile(keys: readonly string[]): boolean {
  return keys.some((k) => memory.has(k) && memory.get(k) !== null);
}

/** Every stored key starting with `prefix`, in either store. */
export function storedKeys(store: Storage, prefix: string): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && k.startsWith(prefix)) keys.push(k);
    }
  } catch {
    /* storage unavailable */
  }
  return keys;
}

/** Keys currently held in memory, including refused removals. */
export function memoryKeys(prefix: string): string[] {
  return [...memory.keys()].filter((k) => k.startsWith(prefix));
}
