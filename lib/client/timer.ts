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
