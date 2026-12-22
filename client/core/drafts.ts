"use client";

import { useEffect } from "react";

const drafts = new Set<symbol>();

/** Marks an unsaved inline draft, so the page is not rebuilt for a new day until it is saved. */
export function useDraftGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const draft = Symbol("draft");
    drafts.add(draft);
    return () => {
      drafts.delete(draft);
    };
  }, [dirty]);
}

/** True while any inline draft is unsaved or any sheet is open. */
export function hasOpenDrafts(): boolean {
  return drafts.size > 0 || document.querySelector("dialog[open]") !== null;
}
