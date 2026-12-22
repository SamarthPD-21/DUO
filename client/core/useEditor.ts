"use client";

import { useState } from "react";
import { ApiError } from "./api";

export const SAVE_FAILED = "Couldn’t save. Try again.";

export function saveError(error: unknown): string {
  return error instanceof ApiError && error.code === "conflict"
    ? "This changed somewhere else. Reload and try again."
    : SAVE_FAILED;
}

const isMissing = (error: unknown) => error instanceof ApiError && error.code === "missing";

/** Runs a delete, treating a record already removed elsewhere as deleted. */
export async function deleteIfPresent(remove: () => Promise<unknown>) {
  try {
    await remove();
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
}

/**
 * The save flow every editor shares. When the record turns out to be deleted elsewhere, `gone` is set and
 * the draft stays, so it can be saved as a new record or discarded.
 */
export function useEditor(missing = false) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foundMissing, setFoundMissing] = useState(false);

  async function attempt(work: () => Promise<void>, describe: (error: unknown) => string = saveError) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (failure) {
      if (isMissing(failure)) setFoundMissing(true);
      else setError(describe(failure));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, gone: missing || foundMissing, attempt };
}

export type Editor = ReturnType<typeof useEditor>;
