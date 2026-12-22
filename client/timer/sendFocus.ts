import type { FocusSession } from "@/shared/types";
import { api, ApiError } from "@/client/core/api";
import type { PendingFocusSave } from "./timerState";

type SendResult =
  | { kind: "saved" }
  | { kind: "missing" }
  | { kind: "rejected" }
  | { kind: "failed" }
  /** The request id is already stored with a different entry; this one was not recorded. */
  | { kind: "conflict" };

const inflight = new Map<string, Promise<SendResult>>();

const sameLink = (stored: number | null, sent: number | null) =>
  stored === sent || stored === null || sent === null;

/**
 * True when the stored record is this entry. Only links may differ: the server
 * clears them when a task or track is deleted, and a deleted task can be
 * unlinked here after the entry was recorded. Date, minutes and note must match.
 */
function storedMatches(stored: FocusSession | undefined, sent: PendingFocusSave): boolean {
  if (!stored) return false;
  return (
    stored.date === sent.date &&
    stored.minutes === sent.minutes &&
    stored.note === sent.note &&
    sameLink(stored.trackId, sent.trackId) &&
    sameLink(stored.taskId, sent.taskId)
  );
}

/** Sends one stored payload. Concurrent callers with the same request id share one request. */
export function sendFocusOnce(payload: PendingFocusSave): Promise<SendResult> {
  const existing = inflight.get(payload.requestId);
  if (existing) return existing;
  const p = (async (): Promise<SendResult> => {
    try {
      // The owner tag stays on this device; only the entry itself is sent.
      const { requestId, date, trackId, taskId, minutes, note } = payload;
      await api.createFocus({ requestId, date, trackId, taskId, minutes, note });
      return { kind: "saved" };
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "conflict")
          return storedMatches(err.focus, payload) ? { kind: "saved" } : { kind: "conflict" };
        if (err.code === "missing") return { kind: "missing" };
        if (err.code === "invalid") return { kind: "rejected" };
      }
      return { kind: "failed" };
    } finally {
      inflight.delete(payload.requestId);
    }
  })();
  inflight.set(payload.requestId, p);
  return p;
}
