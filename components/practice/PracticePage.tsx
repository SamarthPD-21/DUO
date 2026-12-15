'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Practice } from '@/lib/types'
import { api, ApiError, isAbort } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'
import { SolvePicker, platformName } from '@/components/ui/SolvePicker'
import { ContestList, JudgeRow, SolvesBreakdown, formatZoneDateTime } from './PracticeParts'
import { SettingsSheet, LogProblemSheet, ProblemLogSheet } from './PracticeSheets'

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

export function PracticePage({ initial, explicitDate = false }: { initial: Practice; explicitDate?: boolean }) {
  const [data, setData] = useState(initial)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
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

  const reqRef = useRef<AbortController | null>(null)
  const reqId = useRef(0)
  const queryDateRef = useRef(date)

  const refresh = useCallback(async () => {
    reqRef.current?.abort()
    const ac = new AbortController()
    reqRef.current = ac
    const id = ++reqId.current
    try {
      let next = await api.practice(queryDateRef.current, ac.signal)
      if (!explicitDate && next.me.today !== queryDateRef.current) {
        queryDateRef.current = next.me.today
        next = await api.practice(queryDateRef.current, ac.signal)
      }
      if (id !== reqId.current) return
      setData(next)
      setError(null)
    } catch (e) {
      if (isAbort(e)) return
      setError('Couldn’t refresh. Showing the last saved data.')
    }
  }, [explicitDate])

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

  useEffect(() => {
    const t0 = window.setTimeout(() => { void refresh() }, 0)
    const onVis = () => { if (document.visibilityState === 'visible') void refresh() }
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 60000)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearTimeout(t0)
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onVis)
      reqRef.current?.abort()
    }
  }, [refresh])

  const dueSorted = [...data.due].sort((a, b) => (a.revisitOn ?? '').localeCompare(b.revisitOn ?? '') || a.id - b.id)
  const myBreakdown = breakdownNote(mine.estimated, mine.logged)
  const partnerBreakdown = breakdownNote(partner.estimated, partner.logged)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">{isToday ? 'Practice' : formatLongDate(date)}</h1>
          {!isToday ? <Link href="/practice" className="btn-link">Today</Link> : null}
        </div>
        <p className="mt-1 text-[0.875rem] text-graphite">
          {isPast ? 'Past day. Solves show this day; current target and contests stay current.' : isFuture ? 'Future day. Contests only.' : 'One problem at a time.'}
        </p>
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
              <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">{isToday ? 'Today’s solves' : `${formatLongDate(date)} solves`}</h2>
              <button type="button" className="btn-link" onClick={() => setLogListOpen(true)}>Open problem log</button>
            </div>
            {mine.solves.length === 0 ? (
              <p className="meta">{isToday ? 'Start with one problem.' : 'No solves recorded for this day.'}</p>
            ) : (
              <SolvesBreakdown solves={mine.solves} />
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Together</h2>
            <p className="text-[0.9375rem] text-ink">
              {data.me.partner.nickname}: {partner.solved} solved
              {partnerBreakdown ? <span className="meta"> · {partnerBreakdown}</span> : null}
            </p>
            {partner.solves.length > 0 ? (
              <details>
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center text-[0.875rem] font-semibold text-graphite">Show solves</summary>
                <div className="mt-2"><SolvesBreakdown solves={partner.solves} compact /></div>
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
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Contests</h2>
          <button type="button" className="btn-link" onClick={() => setContestsOpen((v) => !v)}>
            {contestsOpen ? 'Show fewer' : 'Show 14 days'}
          </button>
        </div>
        <ContestList contests={data.contests} limit={contestsOpen ? 99 : 2} me={me} partnerNickname={data.me.partner.nickname} timeZone={tz} onChange={refresh} />
      </section>

      {!isFuture && dueSorted.length > 0 ? (
        <>
          <hr className="rule" />
          <section className="space-y-2">
            <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Reviews</h2>
            <ul className="divide-y divide-rule border-y border-rule">
              {dueSorted.map((p) => (
                <li key={p.id} className="py-3">
                  <p className="text-[1rem] text-ink break-words">{p.title}</p>
                  <p className="meta mt-0.5">{platformName(p.platform)} · due {p.revisitOn ?? 'now'}</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" className="btn-ghost" disabled={busy === `rev-${p.id}`} onClick={() => void run(`rev-${p.id}`, async () => { await api.reviewProblem(p.id, 'done', p.revisitStage); await refresh() })}>Done</button>
                    <button type="button" className="btn-ghost" disabled={busy === `rev-${p.id}`} onClick={() => void run(`rev-${p.id}`, async () => { await api.reviewProblem(p.id, 'again', p.revisitStage); await refresh() })}>Again</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}

      {!isFuture ? (
        <>
          <hr className="rule" />
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Judge status</h2>
              <div className="flex items-center gap-4">
                <button type="button" className="btn-link" onClick={() => setSettingsOpen(true)}>Handles and target</button>
                <button type="button" className="btn-link" disabled={busy === 'sync'} onClick={() => void run('sync', async () => { await api.sync(true); await refresh(); setNotice('Sync requested.') })}>
                  {busy === 'sync' ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>
            </div>
            {data.judges.length === 0 ? <p className="meta">No handles connected.</p> : (
              <ul className="space-y-3">
                {data.judges.map((j) => (
                  <li key={j.platform} className="border-b border-rule pb-3"><JudgeRow judge={j} timeZone={tz} /></li>
                ))}
              </ul>
            )}
            <div className="space-y-1">
              <p className="meta font-semibold">Contest feeds</p>
              {data.feeds.map((f) => (
                <p key={f.platform} className="meta">
                  {platformName(f.platform)}: {f.error ? `last issue (${f.error})` : f.goodAt ? `updated ${formatZoneDateTime(f.goodAt, tz)}` : 'not synced yet'}
                </p>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {!isFuture ? (
        <>
          <SettingsSheet key={`settings-${settingsOpen}`} open={settingsOpen} onClose={() => setSettingsOpen(false)} judges={data.judges} target={mine.target} onSaved={refresh} />
          <LogProblemSheet key={`log-${logOpen}-${date}`} open={logOpen} onClose={() => setLogOpen(false)} date={date} onSaved={refresh} />
          <ProblemLogSheet open={logListOpen} onClose={() => setLogListOpen(false)} onChanged={refresh} />
        </>
      ) : null}
    </div>
  )
}
