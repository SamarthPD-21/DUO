'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { Practice, Problem } from '@/lib/types'
import { api, ApiError, isAbort } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'
import { SolvePicker } from '@/components/ui/SolvePicker'
import { ContestList } from './ContestList'
import { JudgeStatus } from './JudgeStatus'
import { LogProblemSheet } from './LogProblemSheet'
import { SettingsSheet } from './PracticeSheets'
import { ProblemLogSheet } from './ProblemLogSheet'
import { ReviewList } from './ReviewList'
import { SolvesBreakdown } from './SolvesBreakdown'
import { usePracticeData } from './usePracticeData'

function errMsg(e: unknown) {
  if (e instanceof ApiError && e.code === 'conflict') return 'This changed somewhere else. Reload and try again.'
  if (e instanceof ApiError && e.code === 'limited') return `Try again in ${e.retryAfter ?? 60} seconds.`
  return 'Couldn’t save. Try again.'
}

function breakdownNote(estimated: number, logged: number): string {
  const parts: string[] = []
  if (estimated > 0) parts.push(`${estimated} estimated`)
  if (logged > 0) parts.push(`${logged} logged`)
  return parts.join(' · ')
}

const HEADING = 'text-[1.25rem] leading-[1.625rem] font-semibold text-ink'
const SHOW_SOLVES =
  'flex min-h-[44px] cursor-pointer list-none items-center text-[0.875rem] font-semibold text-graphite'

function dayHint(isPast: boolean, isFuture: boolean) {
  if (isPast) return 'Past day. Solves show this day; current target and contests stay current.'
  if (isFuture) return 'Future day. Contests only.'
  return 'One problem at a time.'
}

export function PracticePage({ initial, explicitDate = false }: { initial: Practice; explicitDate?: boolean }) {
  const { data, error, setError, refresh } = usePracticeData(initial, explicitDate)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [contestsOpen, setContestsOpen] = useState(false)
  const [logListOpen, setLogListOpen] = useState(false)

  const me = data.me.id
  const tz = data.me.timeZone
  const mine = data.members[me]
  const partner = data.members[data.me.partner.id]
  const date = data.date
  const isToday = date === data.me.today
  const isFuture = date > data.me.today
  const isPast = date < data.me.today

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key)
    setError(null)
    try {
      await fn()
    } catch (e) {
      if (!isAbort(e)) setError(errMsg(e))
    } finally {
      setBusy(null)
    }
  }

  const myBreakdown = breakdownNote(mine.estimated, mine.logged)
  const partnerBreakdown = breakdownNote(partner.estimated, partner.logged)

  function review(p: Problem, action: 'done' | 'again') {
    void run(`rev-${p.id}`, async () => {
      await api.reviewProblem(p.id, action, p.revisitStage)
      await refresh()
    })
  }

  function sync() {
    void run('sync', async () => {
      await api.sync(true)
      await refresh()
      setNotice('Sync requested.')
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">
            {isToday ? 'Practice' : formatLongDate(date)}
          </h1>
          {!isToday ? <Link href="/practice" className="btn-link">Today</Link> : null}
        </div>
        <p className="mt-1 text-[0.875rem] text-graphite">{dayHint(isPast, isFuture)}</p>
      </div>

      {!isFuture ? (
        <>
          <section className="space-y-3">
            <div>
              <p className="text-[1.0625rem] leading-6 text-ink">
                {mine.solved} of {mine.target} solved{isPast ? ' (current target)' : ''}
              </p>
              {myBreakdown ? <p className="meta mt-0.5">{myBreakdown}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SolvePicker connected={data.judges.map((j) => j.platform)} onConnect={() => setSettingsOpen(true)} />
              <button type="button" className="btn-ghost" onClick={() => setLogOpen(true)}>Log problem</button>
            </div>
            {error ? <p role="alert" className="error-text">{error}</p> : null}
            {notice ? <p role="status" className="meta text-pine">{notice}</p> : null}
          </section>

          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={HEADING}>{isToday ? 'Today’s solves' : `${formatLongDate(date)} solves`}</h2>
              <button type="button" className="btn-link" onClick={() => setLogListOpen(true)}>Open problem log</button>
            </div>
            {mine.solves.length === 0 ? (
              <p className="meta">{isToday ? 'Start with one problem.' : 'No solves recorded for this day.'}</p>
            ) : (
              <SolvesBreakdown solves={mine.solves} />
            )}
          </section>

          <section className="space-y-2">
            <h2 className={HEADING}>Together</h2>
            <p className="text-[0.9375rem] text-ink">
              {data.me.partner.nickname}: {partner.solved} solved
              {partnerBreakdown ? <span className="meta"> · {partnerBreakdown}</span> : null}
            </p>
            {partner.solves.length > 0 ? (
              <details>
                <summary className={SHOW_SOLVES}>Show solves</summary>
                <div className="mt-2">
                  <SolvesBreakdown solves={partner.solves} compact />
                </div>
              </details>
            ) : null}
          </section>

          <hr className="rule" />
        </>
      ) : (
        error ? <p role="alert" className="error-text">{error}</p> : null
      )}

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className={HEADING}>Contests</h2>
          <button type="button" className="btn-link" onClick={() => setContestsOpen((v) => !v)}>
            {contestsOpen ? 'Show fewer' : 'Show 14 days'}
          </button>
        </div>
        <ContestList
          contests={data.contests}
          limit={contestsOpen ? 99 : 2}
          me={me}
          partnerNickname={data.me.partner.nickname}
          timeZone={tz}
          onChange={refresh}
        />
      </section>

      {!isFuture && data.due.length > 0 ? (
        <>
          <hr className="rule" />
          <ReviewList due={data.due} busyKey={busy} onReview={review} />
        </>
      ) : null}

      {!isFuture ? (
        <>
          <hr className="rule" />
          <JudgeStatus
            judges={data.judges}
            feeds={data.feeds}
            timeZone={tz}
            syncing={busy === 'sync'}
            onSettings={() => setSettingsOpen(true)}
            onSync={sync}
          />
        </>
      ) : null}

      {!isFuture ? (
        <>
          <SettingsSheet
            key={`settings-${settingsOpen}`}
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            judges={data.judges}
            target={mine.target}
            onSaved={refresh}
          />
          <LogProblemSheet
            key={`log-${logOpen}-${date}`}
            open={logOpen}
            onClose={() => setLogOpen(false)}
            date={date}
            onSaved={refresh}
          />
          <ProblemLogSheet open={logListOpen} onClose={() => setLogListOpen(false)} onChanged={refresh} />
        </>
      ) : null}
    </div>
  )
}
