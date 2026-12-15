import type { Day } from '@/lib/types'
import { ApiError } from '@/lib/client/api'

export type Heart = { id: number; x: number; size: number; drift: number; delay: number }
export function burst(now: number): Heart[] {
  return [
    { id: now, x: -10, size: 11, drift: 10, delay: 0 },
    { id: now + 1, x: 0, size: 13, drift: 18, delay: 0.04 },
    { id: now + 2, x: 9, size: 10, drift: 12, delay: 0.08 },
    { id: now + 3, x: -4, size: 9, drift: 24, delay: 0.02 },
  ]
}

export function em(err: unknown) {
  if (err instanceof ApiError && err.code === 'conflict') return 'This changed somewhere else. Reload and try again.'
  if (err instanceof ApiError && err.code === 'limited') return 'Too many attempts. Try again in a moment.'
  return 'Couldn’t save. Try again.'
}

export function readFlag(key: string) { try { return localStorage.getItem(key) === '1' } catch { return false } }
export function writeFlag(key: string) { try { localStorage.setItem(key, '1') } catch { /* ignore */ } }
export function partnerSig(day: Day) {
  const p = day.members[day.me.partner.id]
  return [p.mission, p.focusMinutes, p.checkedIn ? 1 : 0, p.solved, p.tasks.map((t) => `${t.id}:${t.done ? 1 : 0}`).join(',')].join('|')
}
