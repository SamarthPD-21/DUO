"use client";

import { useState } from "react";
import { ApiError } from "@/client/core/api";

export const SAVE_FAILED = "Couldn’t save. Try again.";

export function saveError(e: unknown): string {
  if (e instanceof ApiError && e.code === "conflict")
    return "This changed somewhere else. Reload and try again.";
  return SAVE_FAILED;
}

const isMissing = (e: unknown) => e instanceof ApiError && e.code === "missing";

/** Runs a delete, treating a record already removed elsewhere as deleted. */
export async function deleteIfPresent(remove: () => Promise<unknown>) {
  try {
    await remove();
  } catch (e) {
    if (!isMissing(e)) throw e;
  }
}

/** Trim the single-line text fields of a patch, leaving everything else as typed. */
export function trimmed<T extends object>(patch: Partial<T>, keys: (keyof T)[]): Partial<T> {
  const out: Partial<T> = { ...patch };
  for (const k of keys) {
    const v = out[k];
    if (typeof v === "string") out[k] = v.trim() as T[keyof T];
  }
  return out;
}

/**
 * Shared save flow for editors of existing records: send only changed fields, and when the record
 * has been deleted elsewhere keep the draft and switch to the "save as new / discard" choice.
 */
export function useEditor() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  async function attempt(fn: () => Promise<void>, fail: (e: unknown) => string = saveError) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      if (isMissing(e)) setGone(true);
      else setErr(fail(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, err, setErr, gone, attempt };
}
