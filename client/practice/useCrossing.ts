"use client";

import { useState } from "react";

/**
 * Counts confirmed changes of `value` from false to true while `scope` (viewer, date or item)
 * stays the same. The first snapshot, and any snapshot for a new scope, never counts, so a
 * flourish only plays for a change seen on this page. A non-zero result is the replay key.
 */
export function useCrossing(value: boolean, scope: string): number {
  const [seen, setSeen] = useState({ value, scope });
  const [count, setCount] = useState(0);
  if (seen.value !== value || seen.scope !== scope) {
    setSeen({ value, scope });
    if (seen.scope === scope && !seen.value && value) setCount((n) => n + 1);
    else if (seen.scope !== scope || !value) setCount(0);
  }
  return count;
}
