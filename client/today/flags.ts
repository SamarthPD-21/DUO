import { ApiError } from "@/client/core/api";

export type Notice = { kind: "ok" | "err"; text: string };

export function em(err: unknown) {
  if (err instanceof ApiError && err.code === "conflict")
    return "This changed somewhere else. Reload and try again.";
  if (err instanceof ApiError && err.code === "limited") return "Too many attempts. Try again in a moment.";
  return "Couldn’t save. Try again.";
}

/** Flags already shown in this tab, so blocked storage never repeats a once-a-day moment. */
const shownHere = new Set<string>();

export function readFlag(key: string) {
  if (shownHere.has(key)) return true;
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function writeFlag(key: string) {
  shownHere.add(key);
  try {
    localStorage.setItem(key, "1");
  } catch {
    /* storage unavailable: the in-memory copy above still holds */
  }
}
