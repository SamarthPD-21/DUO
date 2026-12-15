'use client'

import type { Me } from '@/lib/types'
import { formatClock, remainingNow } from '@/lib/client/timer'
import {
  discardTimer,
  pauseTimer,
  resumeTimer,
  saveTimerFocus,
  saveTimerWithoutTask,
  timerStatusLabel,
  useFocusTimer,
} from '@/lib/client/focusTimer'
import { useNow } from '@/lib/client/useNow'

/** Compact view of the shared focus timer, visible on every planner route. */
export function TimerBanner({ me }: { me: Me }) {
  const s = useFocusTimer(me.id)
  const now = useNow(1000)
  const timer = s.timer
  if (!timer) return null
  const rem = remainingNow(timer, now)
  const locked = Boolean(s.pending || s.savingId)
  const saving = Boolean(s.savingId)

  return (
    <div className="mb-4 border border-rule px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.9375rem] text-ink">
          <span className="font-semibold">Focus</span>{' '}
          <span
            role="timer"
            className="tabular-nums"
            aria-label={`${Math.floor(rem / 60)} minutes ${rem % 60} seconds remaining`}
          >
            {formatClock(rem)}
          </span>{' '}
          <span className="meta" aria-live="polite">{timerStatusLabel(s, rem)}</span>
        </p>
        <div className="flex flex-wrap gap-x-3">
          {!locked && timer.running && rem > 0 ? (
            <button type="button" className="btn-link" onClick={pauseTimer}>Pause</button>
          ) : null}
          {!locked && !timer.running && rem > 0 ? (
            <button type="button" className="btn-link" onClick={resumeTimer}>Resume</button>
          ) : null}
          {s.missingLink ? (
            <button type="button" className="btn-link" disabled={saving} onClick={() => void saveTimerWithoutTask()}>
              Save without task
            </button>
          ) : (
            <button type="button" className="btn-link" disabled={saving} onClick={() => void saveTimerFocus()}>
              {s.pending && !saving ? 'Try again' : 'Save'}
            </button>
          )}
          {/* Discarding from the banner needs the Focus sheet's confirmation once a save is stored. */}
          {!locked ? (
            <button type="button" className="btn-link" onClick={() => discardTimer()}>Discard</button>
          ) : null}
        </div>
      </div>
      {s.error ? <p role="alert" className="error-text mt-1">{s.error}</p> : null}
    </div>
  )
}
