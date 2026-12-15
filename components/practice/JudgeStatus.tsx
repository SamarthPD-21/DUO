'use client'

import type { Practice, Stats } from '@/lib/types'
import { platformName } from '@/components/ui/SolvePicker'
import { formatZoneDateTime } from './practiceFormat'

function JudgeRow({ judge, timeZone }: { judge: Stats; timeZone: string }) {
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
        <p className="meta">
          Max rating: {judge.maxRating ?? '—'} · Rank: {judge.rankLabel ?? '—'} · Contests: {judge.contests ?? '—'}
        </p>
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

function feedStatus(f: Practice['feeds'][number], timeZone: string) {
  if (f.error) return `last issue (${f.error})`
  if (f.goodAt) return `updated ${formatZoneDateTime(f.goodAt, timeZone)}`
  return 'not synced yet'
}

/** Connected judges, their sync state and the contest feeds, with settings and refresh actions. */
export function JudgeStatus({ judges, feeds, timeZone, syncing, onSettings, onSync }: {
  judges: Stats[]
  feeds: Practice['feeds']
  timeZone: string
  syncing: boolean
  onSettings: () => void
  onSync: () => void
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Judge status</h2>
        <div className="flex items-center gap-4">
          <button type="button" className="btn-link" onClick={onSettings}>Handles and target</button>
          <button type="button" className="btn-link" disabled={syncing} onClick={onSync}>
            {syncing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>
      {judges.length === 0 ? <p className="meta">No handles connected.</p> : (
        <ul className="space-y-3">
          {judges.map((j) => (
            <li key={j.platform} className="border-b border-rule pb-3">
              <JudgeRow judge={j} timeZone={timeZone} />
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-1">
        <p className="meta font-semibold">Contest feeds</p>
        {feeds.map((f) => (
          <p key={f.platform} className="meta">
            {platformName(f.platform)}: {feedStatus(f, timeZone)}
          </p>
        ))}
      </div>
    </section>
  )
}
