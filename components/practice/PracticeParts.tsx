'use client'

import { useState } from 'react'
import type { Contest, Solve, Stats, U } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { platformName } from '@/components/ui/SolvePicker'

export function formatZoneDateTime(ts: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ts))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('weekday')} ${get('day')} ${get('month')}, ${get('hour')}:${get('minute')}`
}

export function formatDuration(durationS: number): string {
  const totalMin = Math.max(0, Math.round(durationS / 60))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h > 0 && m === 0) return `${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function labelForSource(s: Solve['source']): string {
  if (s === 'accepted') return 'Accepted'
  if (s === 'estimated') return 'Estimated'
  return 'Logged'
}

export function SolvesBreakdown({ solves, compact = false }: { solves: Solve[]; compact?: boolean }) {
  const verified = solves.filter((s) => s.source === 'accepted')
  const inferredOrManual = solves.filter((s) => s.source !== 'accepted')
  const showGroupLabels = verified.length > 0 && inferredOrManual.length > 0

  return (
    <div className="space-y-3">
      {verified.length > 0 ? (
        <div className="space-y-1">
          {showGroupLabels ? <p className="meta font-semibold">Verified accepts</p> : null}
          <SolveItems solves={verified} compact={compact} />
        </div>
      ) : null}
      {inferredOrManual.length > 0 ? (
        <div className="space-y-1">
          {showGroupLabels ? <p className="meta font-semibold">Estimated &amp; logged</p> : null}
          <SolveItems solves={inferredOrManual} compact={compact} />
        </div>
      ) : null}
    </div>
  )
}

function SolveItems({ solves, compact }: { solves: Solve[]; compact: boolean }) {
  if (compact) {
    return (
      <ul className="space-y-1">
        {solves.map((s, i) => (
          <li key={`${s.platform}-${s.url ?? s.title}-${i}`} className="text-[0.875rem] text-graphite break-words">
            {s.title} <span className="meta">· {platformName(s.platform)} · {labelForSource(s.source)}</span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {solves.map((s, i) => (
        <li key={`${s.platform}-${s.url ?? s.title}-${i}`} className="py-3">
          <div className="min-w-0">
            {s.url ? (
              <a className="text-[1rem] text-pine underline underline-offset-2 break-words" href={s.url} target="_blank" rel="noopener noreferrer">
                {s.title}
              </a>
            ) : (
              <p className="text-[1rem] text-ink break-words">{s.title}</p>
            )}
            <p className="meta mt-0.5">
              {platformName(s.platform)} · {labelForSource(s.source)}{s.difficulty ? ` · ${s.difficulty}` : ''}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function ContestList({ contests, limit, me, partnerNickname, timeZone, onChange }: {
  contests: Contest[]
  limit: number
  me: U
  partnerNickname: string
  timeZone: string
  onChange: () => Promise<void>
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<{ id: string; text: string; targetGoing: boolean } | null>(null)
  const shown = contests.slice(0, limit)
  if (shown.length === 0) return <p className="meta">No upcoming contests.</p>

  async function togglePlan(c: Contest, targetGoing: boolean) {
    setBusy(c.id)
    setErr(null)
    try {
      await api.setContestPlan(c.id, targetGoing)
      await onChange()
    } catch (e) {
      const text = e instanceof ApiError && e.code === 'conflict'
        ? 'This contest has already started.'
        : 'Couldn’t update contest plan. Try again.'
      setErr({ id: c.id, text, targetGoing })
    } finally {
      setBusy(null)
    }
  }

  return (
    <ul className="space-y-3">
      {shown.map((c) => {
        const going = c.going.includes(me)
        const names = c.going.map((u) => (u === me ? 'You' : partnerNickname))
        const rowErr = err?.id === c.id ? err : null
        return (
          <li key={c.id} className="border-b border-rule pb-3">
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-[1rem] text-pine underline underline-offset-2 break-words">
              {c.name}
            </a>
            <p className="meta mt-1">
              {platformName(c.platform)} · {formatZoneDateTime(c.startsAt, timeZone)} · {formatDuration(c.durationS)}
            </p>
            <p className="meta mt-1">{names.length ? `Going: ${names.join(', ')}` : 'No one joined yet'}</p>
            <button
              type="button"
              className="btn-link"
              disabled={busy === c.id}
              onClick={() => void togglePlan(c, !going)}
            >
              {going ? 'Leave plan' : 'Join plan'}
            </button>
            {rowErr ? (
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p role="alert" className="error-text">{rowErr.text}</p>
                <button
                  type="button"
                  className="btn-link"
                  disabled={busy === c.id}
                  onClick={() => void togglePlan(c, rowErr.targetGoing)}
                >
                  Try again
                </button>
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

export function JudgeRow({ judge, timeZone }: { judge: Stats; timeZone: string }) {
  const statusText = judge.ok === false
    ? `Last sync issue: ${judge.error ?? 'unknown'}`
    : judge.ok === true
      ? 'Sync ok'
      : 'Not synced yet'

  return (
    <details>
      <summary className="min-h-[44px] cursor-pointer list-none py-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[1rem] font-semibold text-ink">{platformName(judge.platform)}</p>
          <p className="meta">{judge.handle}</p>
        </div>
        <p className="meta mt-1">{statusText}</p>
        <p className="mt-1 text-[0.875rem] text-graphite">
          Solved: {judge.solved ?? '—'}{judge.rating != null ? ` · Rating ${judge.rating}` : ''}
        </p>
      </summary>
      <div className="mt-2 space-y-1">
        <p className="meta">Easy: {judge.easy ?? '—'} · Medium: {judge.medium ?? '—'} · Hard: {judge.hard ?? '—'}</p>
        <p className="meta">Max rating: {judge.maxRating ?? '—'} · Rank: {judge.rankLabel ?? '—'} · Contests: {judge.contests ?? '—'}</p>
        {judge.platform === 'codeforces' ? (
          <p className="meta">Observed distinct problems from latest 200 submissions.</p>
        ) : null}
        <p className="meta">
          Last successful sync: {judge.lastGoodAt ? formatZoneDateTime(judge.lastGoodAt, timeZone) : 'not yet'}
        </p>
        {judge.fetchedAt && judge.fetchedAt !== judge.lastGoodAt ? (
          <p className="meta">Last attempt: {formatZoneDateTime(judge.fetchedAt, timeZone)}</p>
        ) : null}
      </div>
    </details>
  )
}
