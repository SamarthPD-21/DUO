'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import type { Day } from '@/lib/types'
import { useCalmMotion } from '@/lib/client/motion'
import { useNow } from '@/lib/client/useNow'
import { contestWhen, dueOn, myContests, nextSlot } from './agenda'
import { PracticeRow } from './PracticeRow'
import { partnerSig } from './todayShared'

function PresenceDot({ day }: { day: Day }) {
  const { reduced } = useCalmMotion()
  const [pulse, setPulse] = useState(false)
  const sig = partnerSig(day)
  const prev = useRef(sig)

  useEffect(() => {
    if (prev.current === sig) return
    prev.current = sig
    if (reduced) return
    const on = window.setTimeout(() => setPulse(true), 0)
    const off = window.setTimeout(() => setPulse(false), 500)
    return () => {
      window.clearTimeout(on)
      window.clearTimeout(off)
    }
  }, [sig, reduced])

  const tone = day.me.partner.id === 'sansu' ? 'bg-sansu' : 'bg-samu'
  return (
    <span className="relative inline-flex h-2.5 w-2.5" aria-hidden="true">
      {pulse ? (
        <motion.span
          className={`absolute inset-0 rounded-full ${tone} opacity-40`}
          initial={{ scale: 1, opacity: 0.9 }}
          animate={{ scale: 2.4, opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      ) : null}
      <span className={`relative inline-block h-2.5 w-2.5 rounded-full ${tone}`} />
    </span>
  )
}

/** Compact agenda, practice and partner rows, separated by single fine rules. */
export function TodaySummary({ day, onPartner, onRefresh }: {
  day: Day
  onPartner: (focusMessage: boolean) => void
  onRefresh: () => Promise<void>
}) {
  const router = useRouter()
  const now = useNow(30000)
  const slot = nextSlot(day, now)
  const due = dueOn(day)
  const contests = myContests(day).filter((c) => `k-${c.id}` !== slot?.key)
  const partner = day.members[day.me.partner.id]
  const partnerDone = partner.tasks.filter((t) => t.done).length
  const row = 'flex min-h-[44px] items-center justify-between gap-4'

  return (
    <div className="divide-y divide-rule border-y border-rule">
      {slot ? (
        <button
          type="button"
          className={`${row} w-full text-left`}
          onClick={() => router.push(`/week?date=${day.date}`)}
        >
          <span className="min-w-0 truncate text-[1rem] text-ink">
            <span className="meta mr-3 inline-block min-w-[3.25rem] tabular-nums">{slot.start}</span>
            {slot.kind === 'Contest' ? `Contest · ${slot.title}` : slot.title}
          </span>
          <span className="meta shrink-0">{slot.note}</span>
        </button>
      ) : null}
      {due.length > 0 ? (
        <p className={`${row} text-[0.875rem] leading-5 text-ink`}>
          <span className="min-w-0">
            Due {day.date === day.me.today ? 'today' : 'this day'} · {due[0].title}
            {due[0].isEstimate ? ' (estimated)' : ''}
            {due.length > 1 ? ` +${due.length - 1}` : ''}
          </span>
        </p>
      ) : null}
      {contests.length > 0 ? (
        <p className={`${row} text-[0.875rem] leading-5 text-ink`}>
          <span className="min-w-0">
            Contest · {contests[0].name} {contestWhen(contests[0], day)}
            {contests.length > 1 ? ` +${contests.length - 1}` : ''}
          </span>
        </p>
      ) : null}
      <PracticeRow day={day} onSaved={onRefresh} />
      <div className={row}>
        <button
          type="button"
          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => onPartner(false)}
        >
          <PresenceDot day={day} />
          <span className="font-semibold text-ink">{day.me.partner.nickname}</span>
          <span className="meta">
            {partnerDone > 0 ? `${partnerDone} task${partnerDone === 1 ? '' : 's'} done` : 'View day'}
          </span>
        </button>
        <button type="button" className="btn-link shrink-0" onClick={() => onPartner(true)}>
          {day.unread > 0 ? (
            <span
              className="mr-2 inline-block h-2 w-2 rounded-full bg-pine"
              role="img"
              aria-label={`${day.unread} unread messages`}
            />
          ) : null}
          Say hi
        </button>
      </div>
    </div>
  )
}
