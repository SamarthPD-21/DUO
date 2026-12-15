import { api, ApiError } from './api'
import type { PendingFocusSave } from './timer'

export type SendResult =
  | { kind: 'saved' }
  | { kind: 'missing' }
  | { kind: 'rejected' }
  | { kind: 'failed' }

const inflight = new Map<string, Promise<SendResult>>()

/** Sends one stored payload. Concurrent callers with the same request id share one request. */
export function sendFocusOnce(payload: PendingFocusSave): Promise<SendResult> {
  const existing = inflight.get(payload.requestId)
  if (existing) return existing
  const p = (async (): Promise<SendResult> => {
    try {
      await api.createFocus(payload)
      return { kind: 'saved' }
    } catch (err) {
      if (err instanceof ApiError) {
        // A conflict means this request id was already recorded with since-changed links.
        if (err.code === 'conflict') return { kind: 'saved' }
        if (err.code === 'missing') return { kind: 'missing' }
        if (err.code === 'invalid') return { kind: 'rejected' }
      }
      return { kind: 'failed' }
    } finally {
      inflight.delete(payload.requestId)
    }
  })()
  inflight.set(payload.requestId, p)
  return p
}
