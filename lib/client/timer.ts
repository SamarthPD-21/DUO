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

const KEY = 'duo.timer.v1'
const PENDING_KEY = 'duo.timer.pending.v1'

export type PendingFocusSave = {
  requestId: string
  date: string
  trackId: number | null
  taskId: number | null
  minutes: number
  note: string
}

export function loadPendingSave(): PendingFocusSave | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<PendingFocusSave>
    if (!v || typeof v.requestId !== 'string' || typeof v.date !== 'string' || typeof v.minutes !== 'number') return null
    if (v.trackId !== null && typeof v.trackId !== 'number') return null
    if (v.taskId !== null && typeof v.taskId !== 'number') return null
    if (typeof v.note !== 'string') return null
    return { requestId: v.requestId, date: v.date, trackId: v.trackId ?? null, taskId: v.taskId ?? null, minutes: Math.max(1, Math.floor(v.minutes)), note: v.note }
  } catch { return null }
}

export function savePendingSave(payload: PendingFocusSave | null) {
  if (typeof window === 'undefined') return
  try {
    if (!payload) window.sessionStorage.removeItem(PENDING_KEY)
    else window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(payload))
  } catch {}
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
    if (v.trackId !== null && typeof v.trackId !== 'number') return null
    if (v.taskId !== null && typeof v.taskId !== 'number') return null
    if (v.startedAt !== null && typeof v.startedAt !== 'number') return null
    return {
      requestId: v.requestId,
      owner: v.owner,
      date: v.date,
      trackId: v.trackId ?? null,
      taskId: v.taskId ?? null,
      durationSec: Math.max(1, Math.floor(v.durationSec)),
      remainingSec: Math.max(0, Math.ceil(v.remainingSec)),
      running: v.running,
      startedAt: v.startedAt ?? null,
    }
  } catch {
    return null
  }
}

export function saveTimer(state: TimerState | null) {
  if (typeof window === 'undefined') return
  if (!state) window.sessionStorage.removeItem(KEY)
  else window.sessionStorage.setItem(KEY, JSON.stringify(state))
  window.dispatchEvent(new Event('duo:timer-change'))
}

export function clearOwnedStorage() {
  if (typeof window === 'undefined') return
  try {
    const toRemove: string[] = []
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i)
      if (k && k.startsWith('duo.')) toRemove.push(k)
    }
    for (const k of toRemove) window.sessionStorage.removeItem(k)
  } catch {}
  try {
    const toRemove: string[] = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && k.startsWith('duo.')) toRemove.push(k)
    }
    for (const k of toRemove) window.localStorage.removeItem(k)
  } catch {}
}

export function remainingNow(state: TimerState, now = Date.now()): number {
  if (!state.running || !state.startedAt) return Math.max(0, Math.ceil(state.remainingSec))
  const elapsed = (now - state.startedAt) / 1000
  return Math.max(0, Math.ceil(state.remainingSec - elapsed))
}

export function tick(state: TimerState, now = Date.now()): TimerState {
  const rem = remainingNow(state, now)
  if (!state.running) return { ...state, remainingSec: rem }
  if (rem <= 0) return { ...state, running: false, startedAt: null, remainingSec: 0 }
  return state
}

export function pause(state: TimerState, now = Date.now()): TimerState {
  return { ...state, running: false, startedAt: null, remainingSec: remainingNow(state, now) }
}

export function resume(state: TimerState, now = Date.now()): TimerState {
  const rem = remainingNow(state, now)
  if (rem <= 0) return { ...state, running: false, startedAt: null, remainingSec: 0 }
  return { ...state, running: true, startedAt: now, remainingSec: rem }
}
