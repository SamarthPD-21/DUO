'use client'

import { useSyncExternalStore } from 'react'
import type { U } from '@/lib/types'
import { sendFocusOnce } from './focusSend'
import { notifyDataChanged } from './live'
import {
  TIMER_CHANGE_EVENT,
  elapsedMinutes,
  loadPending,
  loadTimer,
  pause,
  resume,
  savePending,
  saveTimer,
  type PendingFocusSave,
  type TimerState,
} from './timer'

/**
 * One focus timer per tab, shared by the shell banner and the Focus sheet.
 * A save freezes the timer and stores an immutable payload; retries resend it
 * unchanged. Success only clears storage that still belongs to that request.
 */

type Status = { savingId: string | null; error: string | null; missingLink: boolean }

export type FocusTimerSnapshot = Status & {
  timer: TimerState | null
  /** The stored save for the current timer. While present, the timer is locked. */
  pending: PendingFocusSave | null
}

const EMPTY: FocusTimerSnapshot = { timer: null, pending: null, savingId: null, error: null, missingLink: false }

let status: Status = { savingId: null, error: null, missingLink: false }
let snapshot: FocusTimerSnapshot | null = null
const listeners = new Set<() => void>()

function compute(): FocusTimerSnapshot {
  const timer = loadTimer()
  const stored = loadPending('timer')
  const pending = timer && stored && stored.requestId === timer.requestId ? stored : null
  return { ...status, timer, pending }
}

function emit() {
  snapshot = compute()
  for (const l of listeners) l()
}

function setStatus(next: Partial<Status>) {
  status = { ...status, ...next }
  emit()
}

function onStorage(e: StorageEvent) {
  if (e.key === null || e.key.startsWith('duo.')) emit()
}

function onVisible() {
  if (document.visibilityState === 'visible') emit()
}

function subscribe(cb: () => void) {
  if (listeners.size === 0) {
    window.addEventListener(TIMER_CHANGE_EVENT, emit)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
  }
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0) {
      window.removeEventListener(TIMER_CHANGE_EVENT, emit)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }
}

function getSnapshot(): FocusTimerSnapshot {
  if (!snapshot) snapshot = compute()
  return snapshot
}

function getServerSnapshot(): FocusTimerSnapshot {
  return EMPTY
}

export function useFocusTimer(owner: U): FocusTimerSnapshot {
  const s = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  if (!s.timer || s.timer.owner !== owner) return EMPTY
  return s
}

export function startTimer(input: {
  owner: U
  date: string
  trackId: number | null
  taskId: number | null
  minutes: number
}): boolean {
  const current = loadTimer()
  if (current && current.owner === input.owner) return false
  const dur = input.minutes * 60
  setStatus({ error: null, missingLink: false })
  saveTimer({
    requestId: crypto.randomUUID(),
    owner: input.owner,
    date: input.date,
    trackId: input.trackId,
    taskId: input.taskId,
    durationSec: dur,
    remainingSec: dur,
    running: true,
    startedAt: Date.now(),
  })
  return true
}

function lockedTimer(): TimerState | null {
  const timer = loadTimer()
  if (!timer) return null
  const pending = loadPending('timer')
  if (pending && pending.requestId === timer.requestId) return null
  return timer
}

export function pauseTimer() {
  const timer = lockedTimer()
  if (timer && timer.running) saveTimer(pause(timer))
}

export function resumeTimer() {
  const timer = lockedTimer()
  if (timer && !timer.running) saveTimer(resume(timer))
}

async function send(payload: PendingFocusSave): Promise<boolean> {
  const id = payload.requestId
  setStatus({ savingId: id, error: null, missingLink: false })
  const result = await sendFocusOnce(payload)
  const stillCurrent = status.savingId === id
  if (result.kind === 'saved') {
    if (loadPending('timer')?.requestId === id) savePending('timer', null)
    if (loadTimer()?.requestId === id) saveTimer(null)
    if (stillCurrent) setStatus({ savingId: null, error: null, missingLink: false })
    notifyDataChanged()
    return true
  }
  if (!stillCurrent) return false
  if (result.kind === 'missing') {
    setStatus({ savingId: null, missingLink: true, error: 'The linked task was deleted. Save without it?' })
  } else if (result.kind === 'rejected') {
    setStatus({ savingId: null, error: 'This focus can’t be saved. Discard it or try again later.' })
  } else {
    setStatus({ savingId: null, error: 'Couldn’t save focus. Try again.' })
  }
  return false
}

/** Freezes the timer on first save; later calls resend the same stored payload. */
export async function saveTimerFocus(): Promise<boolean> {
  if (status.savingId) return false
  const timer = loadTimer()
  if (!timer) return false
  let pending = loadPending('timer')
  if (!pending || pending.requestId !== timer.requestId) {
    const frozen = pause(timer)
    const minutes = Math.min(1440, elapsedMinutes(frozen))
    if (minutes < 1) {
      setStatus({ error: 'Focus must be at least 1 minute before saving.', missingLink: false })
      return false
    }
    pending = {
      requestId: timer.requestId,
      date: timer.date,
      trackId: timer.trackId,
      taskId: timer.taskId,
      minutes,
      note: '',
    }
    savePending('timer', pending)
    saveTimer(frozen)
  }
  return send(pending)
}

/**
 * Drops a deleted task link. Safe for a stored save too: either it was never
 * recorded, or the server already cleared that link when the task was deleted.
 */
export function unlinkTimerTask(taskId: number): boolean {
  if (status.savingId) return false
  const timer = loadTimer()
  if (!timer || timer.taskId !== taskId) return false
  const pending = loadPending('timer')
  if (pending && pending.requestId === timer.requestId && pending.taskId === taskId) {
    savePending('timer', { ...pending, taskId: null })
  }
  saveTimer({ ...timer, taskId: null })
  if (status.missingLink) setStatus({ missingLink: false, error: null })
  return true
}

export async function saveTimerWithoutTask(): Promise<boolean> {
  const timer = loadTimer()
  if (!timer || timer.taskId === null) return saveTimerFocus()
  unlinkTimerTask(timer.taskId)
  return saveTimerFocus()
}

export function discardTimer(): boolean {
  if (status.savingId) return false
  const timer = loadTimer()
  if (timer && loadPending('timer')?.requestId === timer.requestId) savePending('timer', null)
  setStatus({ error: null, missingLink: false })
  saveTimer(null)
  return true
}

export function timerStatusLabel(s: FocusTimerSnapshot, remaining: number): string {
  if (!s.timer) return ''
  if (s.savingId) return 'Saving…'
  if (s.pending) return 'Not saved yet'
  if (remaining <= 0) return 'Ready to save'
  return s.timer.running ? 'Running' : 'Paused'
}
