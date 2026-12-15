'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Day } from '@/lib/types'
import { api } from '@/lib/client/api'
import { useLiveResource } from '@/lib/client/live'
import { useNow } from '@/lib/client/useNow'
import { flagKey } from '@/lib/client/timer'
import { zoneClock } from '@/lib/client/dates'
import { TodayHeader } from './TodayHeader'
import { TodaySummary } from './TodaySummary'
import { IntentionSection } from './IntentionSection'
import { MyList } from './MyList'
import { FocusSheet } from './FocusSheet'
import { PartnerSheet } from './PartnerSheet'
import { CheckinSheet } from './CheckinSheet'
import { Celebration } from './Celebration'
import { readFlag, writeFlag, type Notice } from './todayShared'

/** Shows the "both finished" moment once per local day, from whichever refresh first sees it. */
function useBothDone(day: Day) {
  const [show, setShow] = useState(false)
  const isToday = day.date === day.me.today
  const mineDone = day.members[day.me.id].tasks.every((t) => t.done) && day.members[day.me.id].tasks.length > 0
  const partner = day.members[day.me.partner.id]
  const partnerDone = partner.tasks.length > 0 && partner.tasks.every((t) => t.done)
  const both = isToday && mineDone && partnerDone

  useEffect(() => {
    if (!both) return
    const key = flagKey(day.me.id, `both.${day.date}`)
    if (readFlag(key)) return
    writeFlag(key)
    const t = window.setTimeout(() => setShow(true), 0)
    return () => window.clearTimeout(t)
  }, [both, day.date, day.me.id])

  const close = useCallback(() => setShow(false), [])
  return { show, close }
}

export function TodayPage({ initialDay }: { initialDay: Day }) {
  const date = initialDay.date
  const load = useCallback((signal: AbortSignal) => api.day(date, signal), [date])
  const { data: day, stale, refresh } = useLiveResource(initialDay, load)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [drawMark, setDrawMark] = useState(false)
  const [editingIntention, setEditingIntention] = useState(false)
  const [partnerOpen, setPartnerOpen] = useState<null | { focusMessage: boolean }>(null)
  const [checkinOpen, setCheckinOpen] = useState(false)
  const [focusOpen, setFocusOpen] = useState(false)
  const celebration = useBothDone(day)
  const now = useNow(60000)

  const isToday = date === day.me.today
  const isFuture = date > day.me.today
  const canCheckin = !isFuture
  const hour = Number(zoneClock(now, day.me.timeZone).time.slice(0, 2))
  const showCheckinShortcut = canCheckin && (!isToday || hour >= 18 || Boolean(day.checkin))
  const mine = day.members[day.me.id]
  const refreshQuietly = useCallback(async () => {
    await refresh()
  }, [refresh])

  return (
    <div className="space-y-3">
      <TodayHeader
        owner={day.me.id}
        date={date}
        today={day.me.today}
        marked={day.marked}
        drawMark={drawMark}
        hasMission={Boolean(mine.mission)}
        canCheckin={canCheckin}
        onIntention={() => setEditingIntention(true)}
        onCheckin={() => setCheckinOpen(true)}
      />

      <TodaySummary
        day={day}
        onPartner={(focusMessage) => setPartnerOpen({ focusMessage })}
        onRefresh={refreshQuietly}
      />

      <IntentionSection
        date={date}
        mission={mine.mission}
        editing={editingIntention}
        setEditing={setEditingIntention}
        onSaved={refresh}
        notify={setNotice}
      />

      <MyList
        day={day}
        refresh={refresh}
        notify={setNotice}
        onMark={() => setDrawMark(true)}
        onFocus={() => setFocusOpen(true)}
      />

      {showCheckinShortcut ? (
        <button type="button" className="btn-ghost" onClick={() => setCheckinOpen(true)}>
          {day.checkin ? 'View check-in' : 'Check in'}
        </button>
      ) : isFuture ? (
        <p className="meta">Planning only for future days.</p>
      ) : null}

      {notice ? (
        <p
          role={notice.kind === 'err' ? 'alert' : 'status'}
          className={notice.kind === 'err' ? 'error-text' : 'meta text-pine'}
        >
          {notice.text}
        </p>
      ) : null}
      {stale ? (
        <p role="status" className="meta">
          Couldn’t refresh. Showing the last saved data.{' '}
          <button type="button" className="btn-link" onClick={() => void refresh()}>Try again</button>
        </p>
      ) : null}

      <PartnerSheet
        day={day}
        open={partnerOpen !== null}
        focusMessage={partnerOpen?.focusMessage ?? false}
        onClose={() => {
          setPartnerOpen(null)
          void refresh()
        }}
      />
      <CheckinSheet
        day={day}
        open={checkinOpen}
        onClose={() => {
          setCheckinOpen(false)
          void refresh()
        }}
      />
      <FocusSheet
        day={day}
        open={focusOpen}
        onClose={() => {
          setFocusOpen(false)
          void refresh()
        }}
      />
      <Celebration show={celebration.show} onClose={celebration.close} />
    </div>
  )
}
