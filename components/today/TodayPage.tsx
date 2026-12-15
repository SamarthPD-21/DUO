'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Day, Task } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'
import { useNow } from '@/lib/client/useNow'
import { TaskRows, TaskEditSheet, CarrySheet, FocusSheet } from './TodayParts'
import { PartnerSheet } from './PartnerSheet'
import { CheckinSheet } from './CheckinSheet'

function em(err: unknown) {
  if (err instanceof ApiError && err.code === 'conflict') return 'This changed somewhere else. Reload and try again.'
  if (err instanceof ApiError && err.code === 'limited') return 'Too many attempts. Try again in a moment.'
  return 'Couldn’t save. Try again.'
}

export function TodayPage({ initialDay }: { initialDay: Day }) {
  const router = useRouter()
  const [day, setDay] = useState(initialDay)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [undo, setUndo] = useState<Task | null>(null)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const [partnerOpen, setPartnerOpen] = useState(false)
  const [partnerFocusMsg, setPartnerFocusMsg] = useState(false)
  const [checkinOpen, setCheckinOpen] = useState(false)
  const [focusOpen, setFocusOpen] = useState(false)
  const [mission, setMission] = useState(initialDay.members[initialDay.me.id].mission)
  const [editingMission, setEditingMission] = useState(false)
  const [showMark, setShowMark] = useState(false)
  const [title, setTitle] = useState('')
  const [carryOpen, setCarryOpen] = useState(false)
  const [carryIds, setCarryIds] = useState<number[]>([])
  const dateRef = useRef<HTMLInputElement>(null)
  const now = useNow(30000)


  const date = day.date
  const meId = day.me.id
  const mine = day.members[meId]
  const partner = day.members[day.me.partner.id]
  const isToday = date === day.me.today
  const isFuture = date > day.me.today
  const canEdit = date <= day.me.today

  async function refresh() {
    try { const next = await api.day(date); setDay(next); setMission(next.members[next.me.id].mission) }
    catch { setMsg({ kind: 'err', text: 'Couldn’t refresh. Showing the last saved data.' }) }
  }
  useEffect(() => {
    const doRefresh = async () => {
      try { const next = await api.day(date); setDay(next); setMission(next.members[next.me.id].mission) } catch { /* keep stale */ }
    }
    const onVis = () => { if (document.visibilityState === 'visible') void doRefresh() }
    document.addEventListener('visibilitychange', onVis); return () => document.removeEventListener('visibilitychange', onVis)
  }, [date])

  const nextSlot = useMemo(() => {
    if (date !== day.me.today) return null
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: day.me.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now))
    const cur = `${parts.find(p => p.type === 'hour')?.value ?? '00'}:${parts.find(p => p.type === 'minute')?.value ?? '00'}`
    const items: { start: string; end: string; title: string; loc?: string }[] = []
    for (const c of day.agenda.classes) if (c.who === meId || c.who === 'both') items.push({ start: c.start, end: c.end, title: c.title, loc: c.location })
    for (const b of day.agenda.blocks) if (b.userId === meId) items.push({ start: b.start, end: b.end, title: b.title })
    const ongoing = items.find(i => i.start <= cur && cur < i.end)
    if (ongoing) return { ...ongoing, note: `ends at ${ongoing.end}` }
    const up = items.filter(i => i.start > cur).sort((a, b) => a.start.localeCompare(b.start))[0]
    if (!up) return null
    const [h, m] = cur.split(':').map(Number); const [uh, um] = up.start.split(':').map(Number)
    return { ...up, note: `in ${(uh * 60 + um) - (h * 60 + m)} min` }
  }, [day, date, meId, now])

  const dueToday = day.agenda.deadlines.filter(d => d.date === date)
  const open = mine.tasks.filter(t => !t.done)
  const pinned = open.filter(t => t.pinned).sort((a, b) => a.sort - b.sort || a.id - b.id)
  const rest = open.filter(t => !t.pinned).sort((a, b) => a.priority - b.priority || a.id - b.id)
  const done = mine.tasks.filter(t => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || b.id - a.id)
  const flatOpen = pinned.concat(rest)

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key); setMsg(null)
    try { await fn() } catch (e) { setMsg({ kind: 'err', text: em(e) }) } finally { setBusy(null) }
  }

  const partnerDone = partner.tasks.filter(t => t.done).length
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: day.me.timeZone, hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).find(p => p.type === 'hour')?.value ?? '0')
  const showCheckin = hour >= 18 || date < day.me.today || !!day.checkin

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">
              <button type="button" className="text-left underline decoration-rule underline-offset-4 hover:decoration-pine" onClick={() => dateRef.current?.showPicker?.() ?? dateRef.current?.click()}>
                {formatLongDate(date)}
              </button>
            </h1>
            <input ref={dateRef} type="date" className="sr-only" aria-label="Pick a date" value={date} onChange={(e) => { const v = e.target.value; if (v) router.push(`/?date=${v}`) }} />
          </div>
          {!isToday ? <button type="button" className="btn-link mt-1" onClick={() => router.push('/')}>Today</button> : null}
          {day.marked || showMark ? (
            <svg aria-hidden="true" width="72" height="10" viewBox="0 0 72 10" className={showMark ? 'duo-mark mt-2 block' : 'mt-2 block'}>
              <line x1="0" y1="2" x2="44" y2="2" stroke="#232C28" strokeWidth="2" strokeLinecap="round" />
              <line x1="0" y1="8" x2="62" y2="8" stroke="#963F30" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : <div className="mt-2 h-[10px]" aria-hidden="true" />}
        </div>
        <details className="relative">
          <summary className="list-none cursor-pointer min-h-[44px] px-2 py-2 text-[0.875rem] text-graphite underline underline-offset-2">Date options</summary>
          <div className="absolute right-0 z-10 mt-1 w-44 border border-rule bg-paper p-2 shadow-sm">
            <button type="button" className="btn-link w-full justify-start" onClick={() => { setEditingMission(true); (document.activeElement as HTMLElement | null)?.blur() }}>{mine.mission ? 'Edit intention' : 'Set intention'}</button>
            {!isFuture ? <button type="button" className="btn-link w-full justify-start" onClick={() => { setCheckinOpen(true); (document.activeElement as HTMLElement | null)?.blur() }}>Check in</button> : null}
          </div>
        </details>
      </div>

      {nextSlot ? (
        <button type="button" className="flex w-full items-baseline justify-between gap-4 border-t border-rule pt-3 text-left" onClick={() => router.push(`/week?date=${date}`)}>
          <span className="min-w-0 truncate text-[1rem] text-ink"><span className="meta mr-3 inline-block min-w-[3.25rem] tabular-nums">{nextSlot.start}</span>{nextSlot.title}{nextSlot.loc ? ` · ${nextSlot.loc}` : ''}</span>
          <span className="meta shrink-0">{nextSlot.note}</span>
        </button>
      ) : null}
      {dueToday.length > 0 ? <p className="border-t border-rule pt-2 text-[0.875rem] leading-5 text-ink">Due today · {dueToday[0].title}{dueToday[0].isEstimate ? ' (estimated)' : ''}{dueToday.length > 1 ? ` +${dueToday.length - 1}` : ''}</p> : null}

      <hr className="rule" />

      <section aria-label="Practice" className="flex items-baseline justify-between gap-4">
        <p className="text-[1rem] text-ink"><span className="font-semibold">Practice</span> <span className="meta ml-2">{mine.solved} of {mine.target} solved</span></p>
        {!isFuture ? (day.connected.length === 0 ? <Link href="/practice" className="btn-link shrink-0">Connect a handle</Link>
          : day.connected.length === 1 ? <a className="btn-link shrink-0" href={day.connected[0] === 'leetcode' ? 'https://leetcode.com/problemset/' : day.connected[0] === 'codeforces' ? 'https://codeforces.com/problemset' : 'https://www.codechef.com/practice'} target="_blank" rel="noopener noreferrer">Solve</a>
          : <Link href={`/practice?date=${date}`} className="btn-link shrink-0">Solve</Link>) : <span className="meta">Planning only</span>}
      </section>

      <hr className="rule" />

      <section aria-label="Partner">
        <button type="button" className="flex w-full items-baseline justify-between gap-4 text-left" onClick={() => { setPartnerFocusMsg(false); setPartnerOpen(true) }}>
          <span className="text-[1rem] text-ink"><span className="font-semibold">{day.me.partner.nickname}</span> <span className="meta ml-2">{partnerDone > 0 ? `${partnerDone} task${partnerDone === 1 ? '' : 's'} done` : 'View day'}</span></span>
          <span className="meta shrink-0">{day.unread > 0 ? <span className="mr-2 inline-block h-2 w-2 rounded-full bg-pine align-middle" aria-label={`${day.unread} unread messages`} /> : null}</span>
        </button>
        <button type="button" className="btn-link" onClick={() => { setPartnerFocusMsg(true); setPartnerOpen(true) }}>Say hi</button>
      </section>

      <hr className="rule" />

      <section aria-label="Intention">
        {editingMission || !mine.mission ? (
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run('mission', async () => { await api.setIntention(date, mission); setEditingMission(false); await refresh(); setMsg({ kind: 'ok', text: 'Saved.' }) }) }}>
            <label className="field-label" htmlFor="mission">Intention</label>
            <input id="mission" className="field" value={mission} maxLength={140} onChange={(e) => setMission(e.target.value)} placeholder="What matters most today?" />
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" type="submit" disabled={busy === 'mission'}>Save</button>
              <button className="btn-ghost" type="button" onClick={() => { setMission(mine.mission); setEditingMission(false) }}>Cancel</button>
              {mine.mission ? <button className="btn-ghost" type="button" onClick={() => void run('mission', async () => { await api.setIntention(date, ''); setMission(''); setEditingMission(false); await refresh() })}>Clear</button> : null}
            </div>
          </form>
        ) : (
          <button type="button" className="w-full text-left" onClick={() => { setMission(mine.mission); setEditingMission(true) }}>
            <p className="text-[1.0625rem] leading-6 text-ink">{mine.mission}</p>
            <span className="meta">Tap to edit</span>
          </button>
        )}
      </section>

      <hr className="rule" />

      <section aria-label="My list" className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">My list</h2>
          <button type="button" className="btn-link" onClick={() => setFocusOpen(true)}>Focus</button>
        </div>

        {isToday && day.yesterdayOpen.length > 0 ? (
          <button type="button" className="btn-link" onClick={() => { setCarryIds(day.yesterdayOpen.map(t => t.id)); setCarryOpen(true) }}>From yesterday ({day.yesterdayOpen.length})</button>
        ) : null}

        {undo ? (
          <div className="flex items-center justify-between gap-3 border border-rule px-3 py-2">
            <p className="text-[0.875rem] text-graphite">Task completed.</p>
            <button type="button" className="btn-link" onClick={() => { const t = undo; setUndo(null); void run(`task-${t.id}`, async () => { await api.updateTask(t.id, { done: false }); await refresh(); setMsg({ kind: 'ok', text: 'Task reopened.' }) }) }}>Undo</button>
          </div>
        ) : null}

        <TaskRows tasks={flatOpen.slice(0, 2)} busy={busy} onToggle={(t) => void run(`task-${t.id}`, async () => { const r = await api.updateTask(t.id, { done: !t.done }); await refresh(); if (r.drawMark) setShowMark(true); if (!t.done) { setUndo(t); setMsg({ kind: 'ok', text: 'Task done.' }) } else { setUndo(null); setMsg({ kind: 'ok', text: 'Task reopened.' }) } })} onOpen={setEditTask} />

        {canEdit ? (
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const v = title.trim(); if (!v) return; void run('add', async () => { await api.createTask({ date, title: v, trackId: null, estMinutes: 25, priority: 2, pinned: false }); setTitle(''); await refresh() }) }}>
            <div className="min-w-0 flex-1">
              <label className="field-label" htmlFor="new-task">Add a task</label>
              <input id="new-task" className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title" maxLength={200} />
            </div>
            <button className="btn-primary" type="submit" disabled={busy === 'add' || !title.trim()}>Add</button>
          </form>
        ) : null}

        <TaskRows tasks={flatOpen.slice(2)} busy={busy} onToggle={(t) => void run(`task-${t.id}`, async () => { const r = await api.updateTask(t.id, { done: !t.done }); await refresh(); if (r.drawMark) setShowMark(true); if (!t.done) { setUndo(t); setMsg({ kind: 'ok', text: 'Task done.' }) } else { setUndo(null); setMsg({ kind: 'ok', text: 'Task reopened.' }) } })} onOpen={setEditTask} />

        {flatOpen.length === 0 ? <p className="meta">No open tasks.</p> : null}

        {done.length > 0 ? (
          <details className="border-t border-rule pt-3">
            <summary className="cursor-pointer list-none text-[0.875rem] font-semibold text-graphite">Done ({done.length})</summary>
            <ul className="mt-2">
              {done.map(task => (
                <li key={task.id} className="flex min-h-[52px] items-start gap-3 border-b border-rule py-2">
                  <label className="mt-1 flex h-[44px] w-[44px] shrink-0 items-center justify-center">
                    <span className="sr-only">Mark {task.title} as not done</span>
                    <input type="checkbox" checked={task.done} disabled={busy === `task-${task.id}`} onChange={() => void run(`task-${task.id}`, async () => { await api.updateTask(task.id, { done: false }); await refresh(); setMsg({ kind: 'ok', text: 'Task reopened.' }) })} className="h-5 w-5 rounded-[4px] border border-graphite accent-[#206149]" />
                  </label>
                  <button type="button" className="min-w-0 flex-1 py-2 text-left" onClick={() => setEditTask(task)}>
                    <span className="block text-[1.0625rem] leading-6 text-graphite line-through">{task.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {showCheckin ? <button type="button" className="btn-ghost" onClick={() => setCheckinOpen(true)}>{day.checkin ? 'View check-in' : 'Check in'}</button> : <button type="button" className="btn-link" onClick={() => setCheckinOpen(true)}>Check in</button>}

      {msg ? <p role={msg.kind === 'err' ? 'alert' : 'status'} className={msg.kind === 'err' ? 'error-text' : 'meta text-pine'}>{msg.text}</p> : null}

      <TaskEditSheet task={editTask} tracks={day.tracks.filter(t => t.userId === meId)} onClose={() => setEditTask(null)} onSaved={refresh} />
      <PartnerSheet day={day} open={partnerOpen} focusMessage={partnerFocusMsg} onClose={() => { setPartnerOpen(false); setPartnerFocusMsg(false); void refresh() }} />
      <CheckinSheet day={day} open={checkinOpen} onClose={() => { setCheckinOpen(false); void refresh() }} />
      <FocusSheet day={day} open={focusOpen} onClose={() => { setFocusOpen(false); void refresh() }} />
      <CarrySheet open={carryOpen} tasks={day.yesterdayOpen} ids={carryIds} setIds={setCarryIds} onClose={() => setCarryOpen(false)} onMove={async () => { await run('carry', async () => { for (const id of carryIds) await api.updateTask(id, { date: day.me.today }); setCarryOpen(false); await refresh() }) }} />
    </div>
  )
}
