'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { Contest, Practice, Problem, ProblemIn, Stats } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'
import { Sheet } from '@/components/ui/Sheet'

function errMsg(e: unknown) { return e instanceof ApiError && e.code === 'conflict' ? 'This changed somewhere else. Reload and try again.' : 'Couldn’t save. Try again.' }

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

  async function refresh() {
    try { setData(await api.practice(date)) } catch { setError('Couldn’t refresh. Showing the last saved data.') }
  }
  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key); setError(null)
    try { await fn() } catch (e) { setError(e instanceof ApiError ? (e.code === 'limited' ? `Try again in ${e.retryAfter ?? 60} seconds.` : errMsg(e)) : 'Something went wrong.') }
    finally { setBusy(null) }
  }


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
          {!isFuture ? <SolveAction connected={data.judges.map(j => j.platform)} /> : null}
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

function SolveAction({ connected }: { connected: string[] }) {
  const hrefFor = (p: string) => p === 'leetcode' ? 'https://leetcode.com/problemset/' : p === 'codeforces' ? 'https://codeforces.com/problemset' : 'https://www.codechef.com/practice'
  if (connected.length === 0) return <a className="btn-link" href="https://leetcode.com/problemset/" target="_blank" rel="noopener noreferrer">Open problem set</a>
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
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[1rem] font-semibold text-ink">{judge.platform}</p>
        <p className="meta">{judge.handle}</p>
      </div>
      <p className="meta mt-1">{judge.ok === false ? `Last sync issue: ${judge.error ?? 'unknown'}` : judge.ok === true ? 'Sync ok' : 'Not synced yet'}</p>
      <p className="mt-1 text-[0.875rem] text-graphite">Solved: {judge.solved ?? '—'}{judge.rating != null ? ` · Rating ${judge.rating}` : ''}{judge.maxRating != null ? ` (max ${judge.maxRating})` : ''}{judge.rankLabel ? ` · ${judge.rankLabel}` : ''}{judge.contests != null ? ` · ${judge.contests} contests` : ''}</p>
    </div>
  )
}

function SettingsSheet({ open, onClose, judges, target, onSaved }: { open: boolean; onClose: () => void; judges: Stats[]; target: number; onSaved: () => Promise<void> }) {
  const [t, setT] = useState(String(target))
  const [lc, setLc] = useState(judges.find(j=>j.platform==='leetcode')?.handle ?? '')
  const [cf, setCf] = useState(judges.find(j=>j.platform==='codeforces')?.handle ?? '')
  const [cc, setCc] = useState(judges.find(j=>j.platform==='codechef')?.handle ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  return (
    <Sheet open={open} title="Handles and target" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api.setTarget(Math.max(1, Math.min(20, Number(t)||3))); await api.setHandles({ leetcode: lc.trim(), codeforces: cf.trim(), codechef: cc.trim() }); await onSaved(); onClose() } catch { setErr('Couldn’t save settings. Try again.') } finally { setBusy(false) } }}>
        <div><label className="field-label" htmlFor="target">Daily target</label><input id="target" type="number" min={1} max={20} className="field" value={t} onChange={e=>setT(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="lc">LeetCode handle</label><input id="lc" className="field" value={lc} onChange={e=>setLc(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="cf">Codeforces handle</label><input id="cf" className="field" value={cf} onChange={e=>setCf(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="cc">CodeChef handle</label><input id="cc" className="field" value={cc} onChange={e=>setCc(e.target.value)} /></div>
        <p className="meta">Leave a handle empty to disconnect it.</p>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </Sheet>
  )
}

function LogProblemSheet({ open, onClose, date, onSaved }: { open: boolean; onClose: () => void; date: string; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [platform, setPlatform] = useState<ProblemIn['platform']>('other')
  const [difficulty, setDifficulty] = useState<ProblemIn['difficulty']>('unknown')
  const [topics, setTopics] = useState('')
  const [notes, setNotes] = useState('')
  const [solvedOn, setSolvedOn] = useState(date)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  return (
    <Sheet open={open} title="Log problem" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api.createProblem({ title: title.trim(), url: url.trim(), platform, difficulty, topics: topics.split(',').map(s=>s.trim()).filter(Boolean), notes, solvedOn }); await onSaved(); onClose() } catch { setErr('Couldn’t save problem. Try again.') } finally { setBusy(false) } }}>
        <div><label className="field-label" htmlFor="p-title">Title</label><input id="p-title" className="field" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={160} /></div>
        <div><label className="field-label" htmlFor="p-url">Link</label><input id="p-url" className="field" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://..." /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="p-platform">Platform</label><select id="p-platform" className="field" value={platform} onChange={e=>setPlatform(e.target.value as ProblemIn['platform'])}><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option><option value="codechef">CodeChef</option><option value="other">Other</option></select></div>
          <div><label className="field-label" htmlFor="p-diff">Difficulty</label><select id="p-diff" className="field" value={difficulty} onChange={e=>setDifficulty(e.target.value as ProblemIn['difficulty'])}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="unknown">Unknown</option></select></div>
        </div>
        <div><label className="field-label" htmlFor="p-topics">Topics (comma separated)</label><input id="p-topics" className="field" value={topics} onChange={e=>setTopics(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="p-date">Solved on</label><input id="p-date" type="date" className="field" value={solvedOn} onChange={e=>setSolvedOn(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="p-notes">Notes</label><textarea id="p-notes" className="field min-h-[88px]" value={notes} onChange={e=>setNotes(e.target.value)} maxLength={4000} /></div>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <button type="submit" className="btn-primary" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save problem'}</button>
      </form>
    </Sheet>
  )
}

function ProblemLogSheet({ open, onClose, onChanged }: { open: boolean; onClose: () => void; onChanged: () => Promise<void> }) {
  const [items, setItems] = useState<Problem[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  useEffect(() => { if (!open) return; let alive = true; void (async () => { try { const p = await api.problems(); if (alive) setItems(p.items) } catch { if (alive) setErr('Couldn’t load problem log.') } })(); return () => { alive = false } }, [open])
  return (
    <Sheet open={open} title="Problem log" onClose={onClose}>
      <div className="space-y-3">
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        {items.length === 0 ? <p className="meta">No logged problems.</p> : items.map(p => (
          <div key={p.id} className="border-b border-rule pb-3">
            <p className="text-[1rem] text-ink break-words">{p.title}</p>
            <p className="meta">{p.platform} · {p.solvedOn}{p.revisitOn ? ` · next review ${p.revisitOn}` : ''}</p>
            <button type="button" className="btn-link" disabled={busy === p.id} onClick={async () => { setBusy(p.id); try { await api.deleteProblem(p.id); setItems(v => v.filter(x=>x.id!==p.id)); await onChanged() } finally { setBusy(null) } }}>Delete</button>
          </div>
        ))}
      </div>
    </Sheet>
  )
}
