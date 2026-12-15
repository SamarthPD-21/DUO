import type { Day } from '@/lib/types'
import { ApiError } from '@/lib/client/api'

export type Notice = { kind: 'ok' | 'err'; text: string }

export function em(err: unknown) {
  if (err instanceof ApiError && err.code === 'conflict') return 'This changed somewhere else. Reload and try again.'
  if (err instanceof ApiError && err.code === 'limited') return 'Too many attempts. Try again in a moment.'
  return 'Couldn’t save. Try again.'
}

export function readFlag(key: string) {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export function writeFlag(key: string) {
  try {
    localStorage.setItem(key, '1')
  } catch {
    /* storage unavailable */
  }
}

export function partnerSig(day: Day) {
  const p = day.members[day.me.partner.id]
  const tasks = p.tasks.map((t) => `${t.id}:${t.done ? 1 : 0}`).join(',')
  return [p.mission, p.focusMinutes, p.checkedIn ? 1 : 0, p.solved, tasks].join('|')
}
