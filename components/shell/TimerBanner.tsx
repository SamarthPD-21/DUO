'use client'

import { useState } from 'react'
import type { Me } from '@/lib/types'
import { formatClock, remainingNow } from '@/lib/client/timer'
import { pauseTimer, resumeTimer, useFocusTimer } from '@/lib/client/focusTimer'
import { useNow } from '@/lib/client/useNow'
import { TimerDiscardDialog, TimerNotices, timerSaveAction, timerStatusLabel } from './TimerParts'

/** Compact view of the shared focus timer, visible on every planner route. */
export function TimerBanner({ me }: { me: Me }) {
  const s = useFocusTimer(me.id)
  const now = useNow(1000)
  const [confirm, setConfirm] = useState(false)
  const timer = s.timer
  if (!timer) return null
  const rem = remainingNow(timer, now)
  const locked = Boolean(s.pending || s.savingId)
  const saving = Boolean(s.savingId)
  const save = timerSaveAction(s, 'Save')

  return (
    <div className="mb-4 space-y-1 border border-rule px-3 py-2">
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
          <button type="button" className="btn-link" disabled={saving} onClick={() => void save.run()}>
            {save.label}
          </button>
          <button type="button" className="btn-link" disabled={saving} onClick={() => setConfirm(true)}>
            Discard
          </button>
        </div>
      </div>
      <TimerNotices s={s} />
      <TimerDiscardDialog open={confirm} onDone={() => setConfirm(false)} />
    </div>
  )
}
