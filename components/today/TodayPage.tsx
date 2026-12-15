'use client'

import { useCallback, useState } from 'react'
import type { Day } from '@/lib/types'
import { api } from '@/lib/client/api'
import { useLiveResource } from '@/lib/client/live'
import { useNow } from '@/lib/client/useNow'
import { zoneClock } from '@/lib/client/dates'
import { useFocusTimer } from '@/lib/client/focusTimer'
import { TodayHeader } from './TodayHeader'
import { ContestLine, TodaySummary, extraContests } from './TodaySummary'
import { TodayWall } from './TodayWall'
import { IntentionSection } from './IntentionSection'
import { MyList } from './MyList'
import { FocusSheet } from './FocusSheet'
import { HomeChat } from './HomeChat'
import { PartnerSheet } from './PartnerSheet'
import { CheckinSheet } from './CheckinSheet'
import { dueOn } from './agenda'
import { useFlourish } from './useFlourish'
import type { Notice } from './todayShared'

const LEFT = 'min-[1180px]:col-start-1'
const RIGHT = 'min-[1180px]:col-start-2 min-[1180px]:row-span-6 min-[1180px]:row-start-1 min-[1180px]:self-start'

function focusEntry() {
  document.getElementById('new-task')?.focus()
}

export function TodayPage({ initialDay }: { initialDay: Day }) {
  const date = initialDay.date
  const load = useCallback((signal: AbortSignal) => api.day(date, signal), [date])
  const { data: day, stale, refresh } = useLiveResource(initialDay, load)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [editingIntention, setEditingIntention] = useState(false)
  const [partnerOpen, setPartnerOpen] = useState<null | { focusMessage: boolean }>(null)
  const [checkinOpen, setCheckinOpen] = useState(false)
  const [focusOpen, setFocusOpen] = useState(false)
  const { flourish, onTick, cancel } = useFlourish(day)
  const timer = useFocusTimer(day.me.id)
  const now = useNow(60000)

  const isToday = date === day.me.today
  const isFuture = date > day.me.today
  const canCheckin = !isFuture
  const hour = Number(zoneClock(now, day.me.timeZone).time.slice(0, 2))
  const showCheckinShortcut = canCheckin && (!isToday || hour >= 18 || Boolean(day.checkin))
  const mine = day.members[day.me.id]
  const contestsBelow = extraContests(day, now).length > 0
  const crowded = dueOn(day).length > 0 || contestsBelow || Boolean(mine.mission) || timer.timer !== null
  const refreshQuietly = useCallback(async () => {
    await refresh()
  }, [refresh])

  return (
    <div
      className={
        'flex flex-col gap-4 min-[1180px]:grid min-[1180px]:grid-cols-[minmax(0,560px)_minmax(0,368px)] '
        + 'min-[1180px]:content-start min-[1180px]:gap-x-8'
      }
    >
      <div className={LEFT}>
        <TodayHeader
          owner={day.me.id}
          date={date}
          today={day.me.today}
          marked={day.marked}
          inkSeq={flourish?.kind === 'ink' ? flourish.seq : null}
          hasMission={Boolean(mine.mission)}
          canCheckin={canCheckin}
          onIntention={() => setEditingIntention(true)}
          onCheckin={() => setCheckinOpen(true)}
        />
      </div>

      <div className={`${LEFT} empty:hidden`}>
        <TodaySummary day={day} contestsHere={!crowded} />
      </div>

      <div className={RIGHT}>
        <TodayWall
          day={day}
          flourish={flourish}
          onPartner={(focusMessage) => setPartnerOpen({ focusMessage })}
          onFirst={focusEntry}
          onRefresh={refreshQuietly}
        />
        <HomeChat me={day.me} unread={day.unread} onClose={() => void refresh()} />
      </div>

      <div className={`${LEFT} empty:hidden`}>
        <IntentionSection
          date={date}
          mission={mine.mission}
          editing={editingIntention}
          setEditing={setEditingIntention}
          onSaved={refresh}
          notify={setNotice}
        />
      </div>

      <div className={LEFT}>
        <MyList
          day={day}
          refresh={refresh}
          notify={setNotice}
          onTick={onTick}
          onReopen={cancel}
          onFocus={() => setFocusOpen(true)}
          entryFirst={crowded}
          belowEntry={crowded ? <ContestLine day={day} now={now} /> : null}
        />
      </div>

      <div className={`${LEFT} space-y-3 empty:hidden`}>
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
      </div>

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
    </div>
  )
}
