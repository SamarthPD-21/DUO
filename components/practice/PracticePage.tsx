'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Contest, Practice, Stats } from '@/lib/types'
import { api, ApiError, isAbort } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'

function errMsg(e: unknown) {
  if (e instanceof ApiError && e.code === 'conflict') return 'This changed somewhere else. Reload and try again.'
  if (e instanceof ApiError && e.code === 'limited') return `Try again in ${e.retryAfter ?? 60} seconds.`
  return 'Couldn’t save. Try again.'
}

export function PracticePage({ initial }: { initial: Practice }) {
  const [data, setData] = useState(initial)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [contestsOpen, setContestsOpen] = useState(false)
  const [logListOpen, setLogListOpen] = useState(false)

  const me = data.me.id
  const mine = data.members[me]
  const partner = data.members[data.me.partner.id]
  const date = data.date
  const isToday = date === data.me.today
  const isFuture = date > data.me.today
  const isPast = date < data.me.today

  const reqRef = useRef<AbortController | null>(null)
  const reqId = useRef(0)
  const refresh = useCallback(async () => {
    reqRef.current?.abort()
    const ac = new AbortController()
    reqRef.current = ac
    const id = ++reqId.current
    try {
      const next = await api.practice(date, ac.signal)
      if (id !== reqId.current) return
      setData(next)
    } catch (e) {
      if (isAbort(e)) return
      setError('Couldn’t refresh. Showing the last saved data.')
    }
  }, [date])
  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key); setError(null)
    try { await fn() } catch (e) { if (!isAbort(e)) setError(errMsg(e)) }
    finally { setBusy(null) }
  }
  useEffect(() => {
    const t0 = window.setTimeout(() => { void refresh() }, 0)
    const onVis = () => { if (document.visibilityState === 'visible') void refresh() }
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 60000)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.clearTimeout(t0); window.clearInterval(tick); document.removeEventListener('visibilitychange', onVis); reqRef.current?.abort() }
  }, [refresh])


  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">{isToday ? 'Practice' : formatLongDate(date)}</h1>
          {!isToday ? <Link href="/practice" className="btn-link">Today</Link> : null}
        </div>
        <p className="mt-1 text-[0.875rem] text-graphite">{isPast ? 'Past day. Counts show this day. Settings and contests stay current.' : isFuture ? 'Future day. Planning only.' : 'One problem at a time.'}</p>
      </div>

      <section className="space-y-2">
        <p className="text-[1.0625rem] leading-6 text-ink">{mine.solved} of {mine.target} solved</p>
        <div className="flex flex-wrap gap-2">
          {!isFuture ? <SolveAction connected={data.judges.map(j => j.platform)} onConnect={() => setSettingsOpen(true)} /> : null}
          <button type="button" className="btn-ghost" onClick={() => setLogOpen(true)}>Log problem</button>
          <button type="button" className="btn-ghost" onClick={() => setSettingsOpen(true)}>Handles and target</button>
          <button type="button" className="btn-ghost" disabled={busy === 'sync'} onClick={() => void run('sync', async () => { await api.sync(true); await refresh(); setNotice('Sync requested.') })}>{busy === 'sync' ? 'Refreshing…' : 'Refresh'}</button>
        </div>
        {error ? <p role="alert" className="error-text">{error}</p> : null}
        {notice ? <p role="status" className="meta text-pine">{notice}</p> : null}
      </section>

      {!isFuture ? (
        <section className="space-y-2">
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Today&apos;s solves</h2>
          {mine.solves.length === 0 ? <p className="meta">{isToday ? 'Start with one problem.' : 'No solves recorded for this day.'}</p> : (
            <ul className="divide-y divide-rule border-y border-rule">
              {mine.solves.map((s, i) => (
                <li key={`${s.platform}-${s.url ?? s.title}-${i}`} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {s.url ? <a className="text-[1rem] text-pine underline underline-offset-2 break-words" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
                        : <p className="text-[1rem] text-ink break-words">{s.title}</p>}
                      <p className="meta mt-0.5">{labelForSource(s.source)}{s.difficulty ? ` · ${s.difficulty}` : ''}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section className="space-y-2">
        <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Together</h2>
        <p className="text-[0.9375rem] text-ink">{data.me.partner.nickname}: {partner.solved} solved</p>
        {partner.solves.length > 0 ? (
          <details>
            <summary className="cursor-pointer py-1 text-[0.875rem] font-semibold text-graphite">Show solves</summary>
            <ul className="mt-2 space-y-1">
              {partner.solves.map((s, i) => <li key={i} className="text-[0.875rem] text-graphite break-words">{s.title} <span className="meta">· {labelForSource(s.source)}</span></li>)}
            </ul>
          </details>
        ) : null}
      </section>

      <hr className="rule" />

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Contests</h2>
          <button type="button" className="btn-link" onClick={() => setContestsOpen(v => !v)}>{contestsOpen ? 'Show fewer' : 'Show 14 days'}</button>
        </div>
        <ContestList contests={data.contests} limit={contestsOpen ? 99 : 2} me={me} onChange={refresh} />
      </section>

      <hr className="rule" />

      <section className="space-y-2">
        <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Reviews</h2>
        {data.due.length === 0 ? <p className="meta">No reviews due.</p> : (
          <ul className="divide-y divide-rule border-y border-rule">
            {data.due.map(p => (
              <li key={p.id} className="py-3">
                <p className="text-[1rem] text-ink break-words">{p.title}</p>
                <p className="meta mt-0.5">{p.platform} · due {p.revisitOn ?? 'now'}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" className="btn-ghost" disabled={busy === `rev-${p.id}`} onClick={() => void run(`rev-${p.id}`, async () => { await api.reviewProblem(p.id, 'done', p.revisitStage); await refresh() })}>Done</button>
                  <button type="button" className="btn-ghost" disabled={busy === `rev-${p.id}`} onClick={() => void run(`rev-${p.id}`, async () => { await api.reviewProblem(p.id, 'again', p.revisitStage); await refresh() })}>Again</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn-link" onClick={() => setLogListOpen(true)}>Open problem log</button>
      </section>

      <section className="space-y-2">
        <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Judge status</h2>
        {data.judges.length === 0 ? <p className="meta">No handles connected.</p> : (
          <ul className="space-y-3">
            {data.judges.map(j => <li key={j.platform} className="border-b border-rule pb-3"><JudgeRow judge={j} /></li>)}
          </ul>
        )}
        <div className="space-y-1">
          {data.feeds.map(f => <p key={f.platform} className="meta">{f.platform}: {f.error ? `last issue (${f.error})` : f.goodAt ? `updated ${new Date(f.goodAt).toLocaleString()}` : 'not synced yet'}</p>)}
        </div>
      </section>

      <SettingsSheet key={`settings-${settingsOpen}-${mine.target}`} open={settingsOpen} onClose={() => setSettingsOpen(false)} judges={data.judges} target={mine.target} onSaved={refresh} />
      <LogProblemSheet key={`log-${logOpen}-${date}`} open={logOpen} onClose={() => setLogOpen(false)} date={date} onSaved={refresh} />
      <ProblemLogSheet open={logListOpen} onClose={() => setLogListOpen(false)} onChanged={refresh} />
    </div>
  )
}

function SolveAction({ connected, onConnect }: { connected: string[]; onConnect: () => void }) {
  const hrefFor = (p: string) => p === 'leetcode' ? 'https://leetcode.com/problemset/' : p === 'codeforces' ? 'https://codeforces.com/problemset' : 'https://www.codechef.com/practice'
  if (connected.length === 0) return <button type="button" className="btn-primary" onClick={onConnect}>Connect a handle</button>
  if (connected.length === 1) return <a className="btn-primary no-underline" href={hrefFor(connected[0])} target="_blank" rel="noopener noreferrer">Solve</a>
  return <details className="relative"><summary className="btn-primary list-none cursor-pointer">Solve</summary><div className="absolute left-0 z-10 mt-2 w-48 border border-rule bg-paper p-2">{connected.map(p => <a key={p} className="block min-h-[44px] px-2 py-2 text-pine underline" href={hrefFor(p)} target="_blank" rel="noopener noreferrer">{p}</a>)}</div></details>
}

function labelForSource(s: string) { return s === 'accepted' ? 'Accepted' : s === 'estimated' ? 'Estimated' : 'Logged' }

function ContestList({ contests, limit, me, onChange }: { contests: Contest[]; limit: number; me: 'samu' | 'sansu'; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null)
  const shown = contests.slice(0, limit)
  if (shown.length === 0) return <p className="meta">No upcoming contests.</p>
  return (
    <ul className="space-y-3">
      {shown.map(c => {
        const going = c.going.includes(me)
        return (
          <li key={c.id} className="border-b border-rule pb-3">
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-[1rem] text-pine underline underline-offset-2 break-words">{c.name}</a>
            <p className="meta mt-1">{c.platform} · {new Date(c.startsAt).toLocaleString()} · {Math.round(c.durationS / 60)} min</p>
            <p className="meta mt-1">{c.going.length ? `Going: ${c.going.join(', ')}` : 'No one joined yet'}</p>
            <button type="button" className="btn-link" disabled={busy === c.id} onClick={async () => { setBusy(c.id); try { await api.setContestPlan(c.id, !going); await onChange() } finally { setBusy(null) } }}>
              {going ? 'Leave plan' : 'Join plan'}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function JudgeRow({ judge }: { judge: Stats }) {
  const updated = judge.lastGoodAt ?? judge.fetchedAt
  return (
    <details>
      <summary className="cursor-pointer list-none">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[1rem] font-semibold text-ink">{judge.platform}</p>
          <p className="meta">{judge.handle}</p>
        </div>
        <p className="meta mt-1">{judge.ok === false ? `Last sync issue: ${judge.error ?? 'unknown'}` : judge.ok === true ? 'Sync ok' : 'Not synced yet'}</p>
        <p className="mt-1 text-[0.875rem] text-graphite">Solved: {judge.solved ?? '—'}{judge.rating != null ? ` · Rating ${judge.rating}` : ''}</p>
      </summary>
      <div className="mt-2 space-y-1">
        <p className="meta">Easy: {judge.easy ?? '—'} · Medium: {judge.medium ?? '—'} · Hard: {judge.hard ?? '—'}</p>
        <p className="meta">Max rating: {judge.maxRating ?? '—'} · Rank: {judge.rankLabel ?? '—'} · Contests: {judge.contests ?? '—'}</p>
        <p className="meta">Last successful sync: {updated ? new Date(updated).toLocaleString() : 'not yet'}</p>
      </div>
    </details>
  )
}

import { SettingsSheet, LogProblemSheet, ProblemLogSheet } from './PracticeSheets'
