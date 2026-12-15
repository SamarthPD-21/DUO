'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import type { Day, Task } from '@/lib/types'
import { api, isAbort } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'
import { useNow } from '@/lib/client/useNow'
import { useCalmMotion } from '@/lib/client/motion'
import { TaskRows, TaskEditSheet, CarrySheet } from './TodayParts'
import { FocusSheet } from './FocusSheet'
import { PartnerSheet } from './PartnerSheet'
import { CheckinSheet } from './CheckinSheet'
import { Celebration } from './Celebration'
import { HeartFloat } from '@/components/ui/Hearts'
import { burst, em, readFlag, writeFlag, partnerSig, type Heart } from './todayShared'

export function TodayPage({ initialDay }: { initialDay: Day }) {
  const router = useRouter()
  const { reduced } = useCalmMotion()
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
  const [missionDirty, setMissionDirty] = useState(false)
  const [editingMission, setEditingMission] = useState(false)
  const [showMark, setShowMark] = useState(false)
  const [title, setTitle] = useState('')
  const [carryOpen, setCarryOpen] = useState(false)
  const [carryIds, setCarryIds] = useState<number[]>([])
  const [celebrate, setCelebrate] = useState(false)
  const [greet, setGreet] = useState(false)
  const [partnerPulse, setPartnerPulse] = useState(false)
  const [tickHearts, setTickHearts] = useState<Heart[]>([])
  const [tickPopId, setTickPopId] = useState<number | null>(null)
  const [heartStyle, setHeartStyle] = useState<{ left: number; top: number } | null>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const tickSeq = useRef(0)
  const prevPartner = useRef(partnerSig(initialDay))
  const seenPartner = useRef(false)
  const reqRef = useRef<AbortController | null>(null)
  const reqId = useRef(0)
  const now = useNow(30000)

  const date = day.date
  const meId = day.me.id
  const mine = day.members[meId]
  const partner = day.members[day.me.partner.id]
  const isToday = date === day.me.today
  const isFuture = date > day.me.today
  const canEditTasks = true
  const canComplete = !isFuture
  const canCheckin = !isFuture
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: day.me.timeZone, hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).find((p) => p.type === 'hour')?.value ?? '0')
  const showCheckinShortcut = canCheckin && (isToday ? hour >= 18 || !!day.checkin : true)

  const refresh = useCallback(async (silent = false) => {
    reqRef.current?.abort()
    const ac = new AbortController()
    reqRef.current = ac
    const id = ++reqId.current
    try {
      const next = await api.day(date, ac.signal)
      if (id !== reqId.current) return
      setDay(next)
      if (!missionDirty) setMission(next.members[next.me.id].mission)
      if (!silent) setMsg(null)
    } catch (err) {
      if (isAbort(err)) return
      setMsg((prev) => prev ?? { kind: 'err', text: 'Couldn’t refresh. Showing the last saved data.' })
    }
  }, [date, missionDirty])

  useEffect(() => { const t = window.setTimeout(() => { void refresh(true) }, 0); return () => window.clearTimeout(t) }, [refresh])

  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') void refresh(true) }
    const onSaved = () => { void refresh(true) }
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(true) }, 60000)
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('duo:timer-saved', onSaved)
    return () => {
      reqRef.current?.abort()
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('duo:timer-saved', onSaved)
    }
  }, [refresh])

  useEffect(() => {
    const key = `duo.greet.${day.me.today}`
    if (readFlag(key)) return
    writeFlag(key)
    const show = window.setTimeout(() => setGreet(true), 0)
    const hide = window.setTimeout(() => setGreet(false), 1400)
    return () => { window.clearTimeout(show); window.clearTimeout(hide) }
  }, [day.me.today])

  useEffect(() => {
    const sig = partnerSig(day)
    if (!seenPartner.current) { seenPartner.current = true; prevPartner.current = sig; return }
    if (sig !== prevPartner.current) {
      prevPartner.current = sig
      const on = window.setTimeout(() => setPartnerPulse(true), 0)
      const off = window.setTimeout(() => setPartnerPulse(false), 500)
      return () => { window.clearTimeout(on); window.clearTimeout(off) }
    }
  }, [day])

  useEffect(() => {
    if (!isToday) return
    const mineDone = mine.tasks.length > 0 && mine.tasks.every((t) => t.done)
    const partnerDone = partner.tasks.length > 0 && partner.tasks.every((t) => t.done)
    if (!mineDone || !partnerDone) return
    const key = `duo.both.${date}`
    if (readFlag(key)) return
    writeFlag(key)
    const show = window.setTimeout(() => setCelebrate(true), 0)
    return () => { window.clearTimeout(show) }
  }, [isToday, mine.tasks, partner.tasks, date])

  const nextSlot = useMemo(() => {
    if (date !== day.me.today) return null
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: day.me.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now))
    const cur = `${parts.find((p) => p.type === 'hour')?.value ?? '00'}:${parts.find((p) => p.type === 'minute')?.value ?? '00'}`
    const items: { start: string; end: string; title: string; loc?: string }[] = []
    for (const c of day.agenda.classes) if (c.who === meId || c.who === 'both') items.push({ start: c.start, end: c.end, title: c.title, loc: c.location })
    for (const b of day.agenda.blocks) if (b.userId === meId) items.push({ start: b.start, end: b.end, title: b.title })
    const ongoing = items.find((i) => i.start <= cur && cur < i.end)
    if (ongoing) return { ...ongoing, note: `ends at ${ongoing.end}` }
    const up = items.filter((i) => i.start > cur).sort((a, b) => a.start.localeCompare(b.start))[0]
    if (!up) return null
    const [h, m] = cur.split(':').map(Number)
    const [uh, um] = up.start.split(':').map(Number)
    return { ...up, note: `in ${(uh * 60 + um) - (h * 60 + m)} min` }
  }, [day, date, meId, now])

  const dueToday = day.agenda.deadlines.filter((d) => d.date === date && (d.who === 'both' || d.who === meId))
  const open = mine.tasks.filter((t) => !t.done)
  const pinned = open.filter((t) => t.pinned).sort((a, b) => a.sort - b.sort || a.id - b.id)
  const rest = open.filter((t) => !t.pinned).sort((a, b) => a.priority - b.priority || a.id - b.id)
  const done = mine.tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || b.id - a.id)
  const flatOpen = pinned.concat(rest)

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key); setMsg(null)
    try { await fn() } catch (e) { if (!isAbort(e)) setMsg({ kind: 'err', text: em(e) }) } finally { setBusy(null) }
  }

  function triggerTickHearts(origin: HTMLElement | null) {
    if (origin) {
      const r = origin.getBoundingClientRect()
      setHeartStyle({ left: r.left + r.width / 2, top: r.top + r.height / 2 })
    }
    if (reduced) return
    tickSeq.current += 1
    const nowId = tickSeq.current * 1000 + Date.now() % 1000
    setTickHearts(burst(nowId))
    window.setTimeout(() => setTickHearts((h) => h.filter((x) => x.id < nowId || x.id > nowId + 10)), 1000)
  }

  function toggleTask(task: Task, origin: HTMLElement | null) {
    if (!canComplete) return
    void run(`task-${task.id}`, async () => {
      const r = await api.updateTask(task.id, { done: !task.done })
      if (!task.done) {
        if (!r.task.done) {
          // server did not accept completion as done (shouldn't happen); skip animation
        } else {
          triggerTickHearts(origin)
          setTickPopId(task.id)
          window.setTimeout(() => setTickPopId(null), 220)
        }
        if (r.task.done) {
          setUndo(task)
          setMsg({ kind: 'ok', text: 'Task done.' })
        }
      } else {
        setUndo(null)
        setMsg({ kind: 'ok', text: 'Task reopened.' })
      }
      if (r.drawMark) setShowMark(true)
      await refresh(true)
    })
  }

  const partnerDone = partner.tasks.filter((t) => t.done).length

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">
              <button type="button" className="text-left underline decoration-rule underline-offset-4 hover:decoration-pine" onClick={() => dateRef.current?.showPicker?.() ?? dateRef.current?.click()}>
                {formatLongDate(date)}
              </button>
            </h1>
            <span className="inline-flex h-6 w-6 items-center justify-center" aria-hidden="true">
              {greet ? (
                <motion.svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="origin-[70%_70%]"
                  initial={reduced ? false : { rotate: 0, opacity: 0 }}
                  animate={reduced ? { opacity: 1 } : { opacity: 1, rotate: [0, 16, -8, 12, -4, 0] }}
                  transition={reduced ? { duration: 0.01 } : { duration: 0.9, ease: 'easeInOut' }}
                >
                  <path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V11" stroke="#52605A" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M10 10.5V4.5a1.5 1.5 0 0 1 3 0V10.5" stroke="#52605A" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M13 10.5V5.5a1.5 1.5 0 0 1 3 0v6" stroke="#52605A" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M16 11.5V8a1.5 1.5 0 0 1 3 0v5.5c0 3-2.2 5.5-5.5 5.5h-1c-2 0-3.7-.9-4.8-2.4L5 13.5a1.6 1.6 0 0 1 2.6-1.8L9 13.6" stroke="#52605A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </motion.svg>
              ) : null}
            </span>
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
        <details className="relative" id="date-options">
          <summary className="list-none cursor-pointer min-h-[44px] px-2 py-2 text-[0.875rem] text-graphite underline underline-offset-2">Date options</summary>
          <div className="absolute right-0 z-10 mt-1 w-44 border border-rule bg-paper p-2 shadow-sm">
            <button type="button" className="btn-link w-full justify-start" onClick={() => { setEditingMission(true); setMissionDirty(true); const d = document.getElementById('date-options') as HTMLDetailsElement | null; if (d) d.open = false }}>{mine.mission ? 'Edit intention' : 'Set intention'}</button>
            {canCheckin ? <button type="button" className="btn-link w-full justify-start" onClick={() => { setCheckinOpen(true); const d = document.getElementById('date-options') as HTMLDetailsElement | null; if (d) d.open = false }}>Check in</button> : null}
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
      {day.agenda.contests.filter((c) => c.going.includes(meId)).slice(0, 1).map((c) => <p key={c.id} className="border-t border-rule pt-2 text-[0.875rem] leading-5 text-ink">Contest · {c.name}</p>)}

      <hr className="rule" />

      <section aria-label="Practice" className="flex items-baseline justify-between gap-4">
        <p className="text-[1rem] text-ink"><Link href={`/practice?date=${date}`} className="font-semibold text-ink no-underline hover:underline">Practice</Link>{!isFuture ? <span className="meta ml-2">{mine.solved} of {mine.target} solved</span> : <span className="meta ml-2">Planning only</span>}</p>
        {!isFuture ? (day.connected.length === 0 ? <Link href={`/practice?date=${date}`} className="btn-link shrink-0">Connect a handle</Link>
          : day.connected.length === 1 ? <a className="btn-link shrink-0" href={day.connected[0] === 'leetcode' ? 'https://leetcode.com/problemset/' : day.connected[0] === 'codeforces' ? 'https://codeforces.com/problemset' : 'https://www.codechef.com/practice'} target="_blank" rel="noopener noreferrer">Solve</a>
          : <Link href={`/practice?date=${date}`} className="btn-link shrink-0">Solve</Link>) : null}
      </section>

      <hr className="rule" />

      <section aria-label="Partner">
        <div className="flex items-baseline justify-between gap-4">
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setPartnerFocusMsg(false); setPartnerOpen(true) }}>
            <span className="text-[1rem] text-ink">
              <span className="inline-flex items-center gap-2 font-semibold">
                <span className="relative inline-flex h-2.5 w-2.5" aria-hidden="true">
                  {partnerPulse && !reduced ? <motion.span className={`absolute inset-0 rounded-full ${day.me.partner.id === 'sansu' ? 'bg-sansu/40' : 'bg-samu/40'}`} initial={{ scale: 1, opacity: 0.9 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} /> : null}
                  <span className={`relative inline-block h-2.5 w-2.5 rounded-full ${day.me.partner.id === 'sansu' ? 'bg-sansu' : 'bg-samu'}`} />
                </span>
                {day.me.partner.nickname}
              </span>
              <span className="meta ml-2">{partnerDone > 0 ? `${partnerDone} task${partnerDone === 1 ? '' : 's'} done` : 'View day'}</span>
            </span>
          </button>
          <button type="button" className="btn-link shrink-0" onClick={() => { setPartnerFocusMsg(true); setPartnerOpen(true) }}>
            {day.unread > 0 ? <span className="mr-2 inline-block h-2 w-2 rounded-full bg-pine align-middle" aria-label={`${day.unread} unread messages`} /> : null}
            Say hi
          </button>
        </div>
      </section>

      <hr className="rule" />

      {(editingMission || mine.mission) ? (
        <>
          <section aria-label="Intention">
            {editingMission ? (
              <form className="space-y-2" onSubmit={(e) => {
                e.preventDefault(); void run('mission', async () => {
                  await api.setIntention(date, mission)
                  setEditingMission(false); setMissionDirty(false); await refresh(true); setMsg({ kind: 'ok', text: 'Saved.' })
                })
              }}>
                <label className="field-label" htmlFor="mission">Intention</label>
                <input id="mission" className="field" value={mission} maxLength={140} onChange={(e) => { setMission(e.target.value); setMissionDirty(true) }} placeholder="What matters most today?" />
                <div className="flex flex-wrap gap-2">
                  <button className="btn-primary" type="submit" disabled={busy === 'mission'}>Save</button>
                  <button className="btn-ghost" type="button" onClick={() => { setMission(mine.mission); setMissionDirty(false); setEditingMission(false) }}>Cancel</button>
                  {mine.mission ? <button className="btn-ghost" type="button" onClick={() => void run('mission', async () => { await api.setIntention(date, ''); setMission(''); setMissionDirty(false); setEditingMission(false); await refresh(true) })}>Clear</button> : null}
                </div>
              </form>
            ) : (
              <button type="button" className="w-full text-left" onClick={() => { setMission(mine.mission); setMissionDirty(false); setEditingMission(true) }}>
                <p className="text-[1.0625rem] leading-6 text-ink">{mine.mission}</p>
                <span className="meta">Tap to edit</span>
              </button>
            )}
          </section>
          <hr className="rule" />
        </>
      ) : null}

      <section aria-label="My list" className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">My list</h2>
          {!isFuture ? <button type="button" className="btn-link" onClick={() => setFocusOpen(true)}>Focus</button> : <span className="meta">Planning only</span>}
        </div>

        {isToday && day.yesterdayOpen.length > 0 ? (
          <button type="button" className="btn-link" onClick={() => { setCarryIds(day.yesterdayOpen.map((t) => t.id)); setCarryOpen(true) }}>From yesterday ({day.yesterdayOpen.length})</button>
        ) : null}

        {undo && canComplete ? (
          <div className="flex items-center justify-between gap-3 border border-rule px-3 py-2">
            <p className="text-[0.875rem] text-graphite">Task completed.</p>
            <button type="button" className="btn-link" onClick={() => { const t = undo; setUndo(null); void run(`task-${t.id}`, async () => { await api.updateTask(t.id, { done: false }); await refresh(true); setMsg({ kind: 'ok', text: 'Task reopened.' }) }) }}>Undo</button>
          </div>
        ) : null}

        <TaskRows tasks={flatOpen.slice(0, 2)} tracks={day.tracks.filter((t) => t.userId === meId)} busy={busy} poppedId={tickPopId} canComplete={canComplete} onToggle={toggleTask} onOpen={setEditTask} />

        {canEditTasks ? (
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const v = title.trim(); if (!v) return; void run('add', async () => { await api.createTask({ date, title: v, trackId: null, estMinutes: 25, priority: 2, pinned: false }); setTitle(''); await refresh(true) }) }}>
            <div className="min-w-0 flex-1">
              <label className="field-label" htmlFor="new-task">Add a task</label>
              <input id="new-task" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title" maxLength={200} />
            </div>
            <button className="btn-primary" type="submit" disabled={busy === 'add' || !title.trim()}>Add</button>
          </form>
        ) : null}

        <TaskRows tasks={flatOpen.slice(2)} tracks={day.tracks.filter((t) => t.userId === meId)} busy={busy} poppedId={tickPopId} canComplete={canComplete} onToggle={toggleTask} onOpen={setEditTask} />

        {flatOpen.length === 0 ? <p className="meta">{isFuture ? 'No tasks planned for this day.' : 'No open tasks.'}</p> : null}

        {done.length > 0 ? (
          <details className="border-t border-rule pt-3">
            <summary className="cursor-pointer list-none text-[0.875rem] font-semibold text-graphite">Done ({done.length})</summary>
            <ul className="mt-2">
              {done.map((task) => (
                <li key={task.id} className="flex min-h-[52px] items-start gap-3 border-b border-rule py-2">
                  <label className="mt-1 flex h-[44px] w-[44px] shrink-0 items-center justify-center">
                    <span className="sr-only">Mark {task.title} as not done</span>
                    <input type="checkbox" checked={task.done} disabled={!canComplete || busy === `task-${task.id}`} onChange={(e) => toggleTask(task, e.currentTarget as HTMLElement)} className="h-5 w-5 rounded-[4px] border border-graphite accent-[#206149]" />
                  </label>
                  <button type="button" className="min-w-0 flex-1 py-2 text-left" onClick={() => setEditTask(task)}>
                    <span className="block text-[1.0625rem] leading-6 text-graphite line-through">{task.title}</span>
                    {task.trackId ? <span className="meta block">{day.tracks.find((x) => x.id === task.trackId)?.name ?? 'Track'}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {showCheckinShortcut ? <button type="button" className="btn-ghost" onClick={() => setCheckinOpen(true)}>{day.checkin ? 'View check-in' : 'Check in'}</button> : isFuture ? <p className="meta">Planning only for future days.</p> : null}

      {msg ? <p role={msg.kind === 'err' ? 'alert' : 'status'} className={msg.kind === 'err' ? 'error-text' : 'meta text-pine'}>{msg.text}</p> : null}

      <TaskEditSheet task={editTask} tracks={day.tracks.filter((t) => t.userId === meId)} canComplete={canComplete} onClose={() => setEditTask(null)} onSaved={() => refresh(true)} />
      <PartnerSheet day={day} open={partnerOpen} focusMessage={partnerFocusMsg} onClose={() => { setPartnerOpen(false); setPartnerFocusMsg(false); void refresh(true) }} />
      <CheckinSheet day={day} open={checkinOpen} onClose={() => { setCheckinOpen(false); void refresh(true) }} />
      <FocusSheet day={day} open={focusOpen} onClose={() => { setFocusOpen(false); void refresh(true) }} />
      <CarrySheet open={carryOpen} tasks={day.yesterdayOpen} ids={carryIds} setIds={setCarryIds} onClose={() => setCarryOpen(false)} onMove={async () => { await run('carry', async () => { for (const id of carryIds) await api.updateTask(id, { date: day.me.today }); setCarryOpen(false); await refresh(true) }) }} />
      <Celebration show={celebrate} onClose={() => setCelebrate(false)} />
      {heartStyle ? <div className="pointer-events-none fixed z-40" style={heartStyle} aria-hidden="true"><HeartFloat hearts={tickHearts} /></div> : null}
    </div>
  )
}
