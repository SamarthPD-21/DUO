'use client'

import { useEffect, useRef } from 'react'
import type { Me } from '@/lib/types'
import { formatClock, remainingNow, type TimerState } from '@/lib/client/timer'
import { finishTimer, useFocusTimer } from '@/lib/client/focusTimer'
import { completeRound, endBreak } from '@/lib/client/pomodoro'
import { announceFinish } from '@/lib/client/timerAlerts'
import { timerView } from '@/lib/client/timerView'
import { useNow } from '@/lib/client/useNow'
import { useTitleClock } from '@/lib/client/useTimerKeys'

function complete(timer: TimerState) {
  const phase = timer.pomo?.phase
  if (phase === 'break') endBreak()
  else if (phase === 'focus') void completeRound(timer)
  else finishTimer()
  announceFinish(timer.owner, phase === 'break' ? 'break' : 'focus')
}

/**
 * The one place a running timer is watched on every planner route: it ends the
 * timer when its time is up (once), and keeps the time in the tab title.
 */
export function TimerEffects({ me }: { me: Me }) {
  const s = useFocusTimer(me.id)
  const now = useNow(1000)
  const done = useRef<string | null>(null)
  const timer = s.timer
  const live = timer && timer.running && !s.pending && !s.savingId ? timer : null

  useTitleClock(live ? formatClock(timerView(live, now).shown) : null)

  useEffect(() => {
    if (!live || remainingNow(live, now) > 0) return
    const key = `${live.requestId}:${live.pomo?.phase ?? ''}`
    if (done.current === key) return
    done.current = key
    complete(live)
  }, [live, now])

  return null
}
