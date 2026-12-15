export type TimerState = {
  requestId: string
  owner: string
  date: string
  trackId: number | null
  taskId: number | null
  durationSec: number
  remainingSec: number
  running: boolean
  startedAt: number | null
}

/** One logical focus save. Once stored, the same id and body are resent until acknowledged. */
export type PendingFocusSave = {
  requestId: string
  date: string
  trackId: number | null
  taskId: number | null
  minutes: number
  note: string
}

export type PendingKind = 'timer' | 'manual'

const KEY = 'duo.timer.v1'
const PENDING_KEYS: Record<PendingKind, string> = {
  timer: 'duo.timer.pending.v1',
  manual: 'duo.focus.manual.v1',
}

export const TIMER_CHANGE_EVENT = 'duo:timer-change'

function isNullableNumber(v: unknown): v is number | null {
  return v === null || typeof v === 'number'
}

export function loadPending(kind: PendingKind): PendingFocusSave | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEYS[kind])
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<PendingFocusSave>
    if (!v || typeof v.requestId !== 'string' || typeof v.date !== 'string') return null
    if (typeof v.minutes !== 'number' || typeof v.note !== 'string') return null
    if (!isNullableNumber(v.trackId) || !isNullableNumber(v.taskId)) return null
    return {
      requestId: v.requestId,
      date: v.date,
      trackId: v.trackId,
      taskId: v.taskId,
      minutes: Math.max(1, Math.floor(v.minutes)),
      note: v.note,
    }
  } catch {
    return null
  }
}

export function savePending(kind: PendingKind, payload: PendingFocusSave | null) {
  if (typeof window === 'undefined') return
  try {
    if (!payload) window.sessionStorage.removeItem(PENDING_KEYS[kind])
    else window.sessionStorage.setItem(PENDING_KEYS[kind], JSON.stringify(payload))
  } catch {}
  window.dispatchEvent(new Event(TIMER_CHANGE_EVENT))
}

export function loadTimer(): TimerState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<TimerState>
    if (!v || typeof v.requestId !== 'string') return null
    if (v.owner !== 'samu' && v.owner !== 'sansu') return null
    if (typeof v.date !== 'string' || typeof v.durationSec !== 'number' || typeof v.remainingSec !== 'number') return null
    if (typeof v.running !== 'boolean') return null
    if (!isNullableNumber(v.trackId) || !isNullableNumber(v.taskId) || !isNullableNumber(v.startedAt)) return null
    return {
      requestId: v.requestId,
      owner: v.owner,
      date: v.date,
      trackId: v.trackId,
      taskId: v.taskId,
      durationSec: Math.max(1, Math.floor(v.durationSec)),
      remainingSec: Math.max(0, Math.ceil(v.remainingSec)),
      running: v.running,
      startedAt: v.startedAt,
    }
  } catch {
    return null
  }
}

export function saveTimer(state: TimerState | null) {
  if (typeof window === 'undefined') return
  try {
    if (!state) window.sessionStorage.removeItem(KEY)
    else window.sessionStorage.setItem(KEY, JSON.stringify(state))
  } catch {}
  window.dispatchEvent(new Event(TIMER_CHANGE_EVENT))
}

export function clearOwnedStorage() {
  if (typeof window === 'undefined') return
  for (const store of [window.sessionStorage, window.localStorage]) {
    try {
      const toRemove: string[] = []
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i)
        if (k && k.startsWith('duo.')) toRemove.push(k)
      }
      for (const k of toRemove) store.removeItem(k)
    } catch {}
  }
}

export function remainingNow(state: TimerState, now = Date.now()): number {
  if (!state.running || !state.startedAt) return Math.max(0, Math.ceil(state.remainingSec))
  const elapsed = (now - state.startedAt) / 1000
  return Math.max(0, Math.ceil(state.remainingSec - elapsed))
}

export function elapsedMinutes(state: TimerState, now = Date.now()): number {
  return Math.floor((state.durationSec - remainingNow(state, now)) / 60)
}

export function pause(state: TimerState, now = Date.now()): TimerState {
  return { ...state, running: false, startedAt: null, remainingSec: remainingNow(state, now) }
}

export function resume(state: TimerState, now = Date.now()): TimerState {
  const rem = remainingNow(state, now)
  if (rem <= 0) return { ...state, running: false, startedAt: null, remainingSec: 0 }
  return { ...state, running: true, startedAt: now, remainingSec: rem }
}

export function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
