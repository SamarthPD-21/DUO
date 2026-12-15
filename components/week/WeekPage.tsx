'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Block, Deadline, Goal, Note, Slot, Week } from '@/lib/types'
import { api, isAbort } from '@/lib/client/api'
import { addDays, formatLongDate, mondayOf } from '@/lib/client/dates'
import { BlockSheet, ClassSheet, DeadlineSheet, GoalSheet, NoteSheet } from './WeekSheets'

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type AgendaItem = {
  time: string
  end?: string
  sortStart: number
  sortEnd: number
  title: string
  owner: string
  who: 'samu' | 'sansu' | 'both'
  participants: Array<'samu' | 'sansu'>
  kind: 'Deadline' | 'Goal' | 'Class' | 'Block' | 'Contest'
  id: string
  block?: Block
  slot?: Slot
  overlap: boolean
  continuation?: boolean
}

function minutes(t: string) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function localParts(ts: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ts))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
}

export function WeekPage({ initial, selectedDate }: { initial: Week; selectedDate: string }) {
  const router = useRouter()
  const [data, setData] = useState(initial)
  const [date, setDate] = useState(selectedDate)
  const [who, setWho] = useState<'both' | 'samu' | 'sansu'>('both')
  const [msg, setMsg] = useState<string | null>(null)
  const [sheet, setSheet] = useState<null | 'class' | 'deadline' | 'goal' | 'note' | 'block'>(null)
  const [editClassId, setEditClassId] = useState<number | null>(null)
  const [editBlockId, setEditBlockId] = useState<number | null>(null)
  const [editGoalId, setEditGoalId] = useState<number | null>(null)
  const [editDeadlineId, setEditDeadlineId] = useState<number | null>(null)
  const [editNoteId, setEditNoteId] = useState<number | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [deadlines, setDeadlines] = useState<Deadline[]>([])
  const [classes, setClasses] = useState<Slot[]>([])
  const req = useRef<AbortController | null>(null)
  const reqId = useRef(0)


  const from = data.days[0]?.date ?? mondayOf(selectedDate)
  const today = data.me.today
  const tz = data.me.timeZone

  const refresh = useCallback(async () => {
    req.current?.abort()
    const ac = new AbortController()
    req.current = ac
    const id = ++reqId.current
    try {
      const [w, n, g, d, c] = await Promise.all([api.week(from, ac.signal), api.notes(ac.signal), api.goals(ac.signal), api.deadlines(ac.signal), api.classes(ac.signal)])
      if (id !== reqId.current) return
      setData(w); setNotes(n); setGoals(g); setDeadlines(d); setClasses(c); setMsg(null)
    } catch (err) {
      if (isAbort(err)) return
      setMsg('Couldn’t refresh. Showing the last saved data.')
    }
  }, [from])

  useEffect(() => {
    const t = window.setTimeout(() => { void refresh() }, 0)
    return () => window.clearTimeout(t)
  }, [refresh])
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') void refresh() }
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 60000)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', onVis); req.current?.abort() }
  }, [refresh])

  const day = data.days.find((d) => d.date === date) ?? data.days[0]
  const nameOf = useCallback((id: 'samu' | 'sansu') => (id === data.me.id ? 'You' : data.me.partner.nickname), [data.me.id, data.me.partner.nickname])
  const labelWho = useCallback((w: 'samu' | 'sansu' | 'both') => (w === 'both' ? 'Both' : nameOf(w)), [nameOf])
  const meId = data.me.id

  const agendaItems = useMemo(() => {
    if (!day) return [] as AgendaItem[]
    const ownerFilter = (w: 'samu' | 'sansu' | 'both') => who === 'both' ? true : w === 'both' || w === who
    const items: AgendaItem[] = []
    for (const d of day.deadlines) if (ownerFilter(d.who)) items.push({ time: '—', sortStart: -1, sortEnd: -1, title: `${d.title}${d.isEstimate ? ' (estimated)' : ''}`, owner: labelWho(d.who), who: d.who, participants: d.who === 'both' ? ['samu', 'sansu'] : [d.who], kind: 'Deadline', id: `d-${d.id}`, overlap: false })
    for (const g of day.goals) if (ownerFilter(g.userId)) items.push({ time: '—', sortStart: -1, sortEnd: -1, title: g.title, owner: nameOf(g.userId), who: g.userId, participants: [g.userId], kind: 'Goal', id: `g-${g.id}`, overlap: false })
    for (const c of day.classes) if (ownerFilter(c.who)) items.push({ time: c.start, end: c.end, sortStart: minutes(c.start), sortEnd: minutes(c.end), title: `${c.title}${c.location ? ` · ${c.location}` : ''}`, owner: labelWho(c.who), who: c.who, participants: c.who === 'both' ? ['samu', 'sansu'] : [c.who], kind: 'Class', id: `c-${c.id}`, slot: c, overlap: false })
    for (const b of day.blocks) if (ownerFilter(b.userId)) items.push({ time: b.start, end: b.end, sortStart: minutes(b.start), sortEnd: minutes(b.end), title: b.title, owner: nameOf(b.userId), who: b.userId, participants: [b.userId], kind: 'Block', id: `b-${b.id}`, block: b, overlap: false })
    for (const c of day.contests) {
      const visible = who === 'both' ? c.going : c.going.filter((id) => id === who)
      if (visible.length === 0) continue
      const start = localParts(c.startsAt, tz)
      const end = localParts(c.startsAt + c.durationS * 1000, tz)
      const startsToday = start.date === day.date
      const endsToday = end.date === day.date
      const time = startsToday ? start.time : '00:00'
      const endTime = endsToday ? end.time : '24:00'
      const cont = !startsToday
      const owner = visible.length === 2 ? 'Both' : nameOf(visible[0])
      items.push({ time, end: endTime === '24:00' ? undefined : endTime, sortStart: minutes(time), sortEnd: endTime === '24:00' ? 1440 : minutes(endTime), title: `${c.name}${cont ? ' (continues)' : ''}`, owner, who: visible.length === 2 ? 'both' : visible[0], participants: visible as Array<'samu' | 'sansu'>, kind: 'Contest', id: `k-${c.id}`, overlap: false, continuation: cont })
    }
    const kindRank: Record<AgendaItem['kind'], number> = { Deadline: 0, Goal: 1, Class: 2, Block: 3, Contest: 4 }
    items.sort((a, b) => {
      const at = a.time === '—' ? -1 : a.sortStart
      const bt = b.time === '—' ? -1 : b.sortStart
      return at - bt || kindRank[a.kind] - kindRank[b.kind] || a.id.localeCompare(b.id)
    })
    return items.map((it, idx) => {
      let overlap = false
      if (it.sortStart >= 0 && it.sortEnd > it.sortStart) {
        for (let j = 0; j < items.length; j++) {
          if (j === idx) continue
          const o = items[j]
          if (o.sortStart < 0 || o.sortEnd <= o.sortStart) continue
          if (it.sortStart < o.sortEnd && o.sortStart < it.sortEnd && it.participants.some((p) => o.participants.includes(p))) { overlap = true; break }
        }
      }
      return { ...it, overlap }
    })
  }, [day, who, tz, labelWho, nameOf])

  function openBlock(b: Block | null) { setEditBlockId(b?.id ?? null); setSheet('block') }
  function openClass(c: Slot | null) { setEditClassId(c?.id ?? null); setSheet('class') }
  function openGoal(g: Goal | null) { setEditGoalId(g?.id ?? null); setSheet('goal') }
  function openDeadline(d: Deadline | null) { setEditDeadlineId(d?.id ?? null); setSheet('deadline') }
  function openNote(n: Note | null) { setEditNoteId(n?.id ?? null); setSheet('note') }

  const editBlock = editBlockId == null ? null : day?.blocks.find((b) => b.id === editBlockId) ?? null
  const editClass = editClassId == null ? null : classes.find((c) => c.id === editClassId) ?? null
  const editGoal = editGoalId == null ? null : goals.find((g) => g.id === editGoalId) ?? null
  const editDeadline = editDeadlineId == null ? null : deadlines.find((d) => d.id === editDeadlineId) ?? null
  const editNote = editNoteId == null ? null : notes.find((n) => n.id === editNoteId) ?? null
  const canEditGoal = !editGoal || editGoal.userId === meId
  const canEditBlock = !editBlock || editBlock.userId === meId

  const upcomingDeadlines = [...deadlines].filter((d) => d.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const pastDeadlines = [...deadlines].filter((d) => d.date < today).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">Week</h1>
        <p className="mt-1 text-[0.875rem] text-graphite">A shared plan for the week.</p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, -7)}`)}>Previous week</button>
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${today}`)}>Today</button>
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, 7)}`)}>Next week</button>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[308px] grid-cols-7 gap-1">
            {data.days.map((d, i) => {
              const selected = d.date === date
              return (
                <button key={d.date} type="button" aria-pressed={selected} aria-current={selected ? 'date' : undefined}
                  onClick={() => { setDate(d.date); router.replace(`/week?date=${d.date}`) }}
                  className={`min-h-[44px] min-w-[44px] border-b-2 px-1 py-2 text-center ${selected ? 'border-pine text-pine' : 'border-transparent text-graphite'}`}>
                  <span className="block text-[0.75rem] leading-4">{WD[i]}</span>
                  <span className="block text-[1rem] font-semibold tabular-nums">{d.date.slice(8)}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex gap-2">
          {(['both', 'samu', 'sansu'] as const).map((w) => (
            <button key={w} type="button" aria-pressed={who === w} className={`min-h-[44px] border px-3 text-[0.875rem] font-semibold ${who === w ? 'border-pine text-pine' : 'border-graphite text-graphite'}`} onClick={() => setWho(w)}>
              {w === 'both' ? 'Both' : w === data.me.id ? 'You' : data.me.partner.nickname}
            </button>
          ))}
        </div>
      </div>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">{formatLongDate(date)}</h2>
          <button type="button" className="btn-primary" onClick={() => openBlock(null)}>Add block</button>
        </div>
        {agendaItems.length === 0 ? <p className="meta">No plans for this day.</p> : (
          <ul className="divide-y divide-rule border-y border-rule">
            {agendaItems.map((it) => (
              <li key={it.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[1rem] text-ink break-words"><span className="meta mr-3 inline-block min-w-[3.25rem] tabular-nums">{it.time}</span>{it.title}</p>
                    <p className="meta mt-0.5">{it.owner}{it.kind !== 'Class' && it.kind !== 'Block' ? ` · ${it.kind}` : ''}{it.overlap ? ' · Overlaps' : ''}</p>
                  </div>
                  {it.kind === 'Block' && it.block && it.block.userId === meId ? <button className="btn-link" onClick={() => openBlock(it.block ?? null)}>Edit</button> : null}
                  {it.kind === 'Class' && it.slot ? <button className="btn-link" onClick={() => openClass(it.slot ?? null)}>Edit</button> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {msg ? <p role="alert" className="error-text">{msg}</p> : null}
      <hr className="rule" />

      <Disclosure title="Classes" actionLabel="Add class" onAction={() => openClass(null)}>
        {classes.length === 0 ? <p className="meta">No classes.</p> : <ul className="space-y-2">{[...classes].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start) || a.id - b.id).map((c) => <li key={c.id} className="flex items-start justify-between gap-3 border-b border-rule pb-2"><div><p className="text-[0.9375rem] text-ink">{c.title} <span className="meta">· {WD[c.weekday - 1]} {c.start}-{c.end}</span></p><p className="meta">{labelWho(c.who)}{c.location ? ` · ${c.location}` : ''}</p></div><button className="btn-link" onClick={() => openClass(c)}>Edit</button></li>)}</ul>}
      </Disclosure>

      <Disclosure title="Deadlines" actionLabel="Add deadline" onAction={() => openDeadline(null)}>
        {deadlines.length === 0 ? <p className="meta">No deadlines.</p> : (
          <div className="space-y-3">
            <ul className="space-y-2">{upcomingDeadlines.map((d) => <DeadlineRow key={d.id} d={d} labelWho={labelWho} onEdit={() => openDeadline(d)} />)}</ul>
            {pastDeadlines.length > 0 ? <details><summary className="cursor-pointer list-none text-[0.875rem] font-semibold text-graphite">Past deadlines ({pastDeadlines.length})</summary><ul className="mt-2 space-y-2">{pastDeadlines.map((d) => <DeadlineRow key={d.id} d={d} labelWho={labelWho} onEdit={() => openDeadline(d)} />)}</ul></details> : null}
          </div>
        )}
      </Disclosure>

      <Disclosure title="Goals" actionLabel="Add goal" onAction={() => openGoal(null)}>
        {goals.length === 0 ? <p className="meta">No goals.</p> : <GoalList goals={goals} meId={meId} tracks={data.tracks} nameOf={nameOf} onOpen={openGoal} />}
      </Disclosure>

      <Disclosure title="Shared notes" actionLabel="Add note" onAction={() => openNote(null)}>
        {notes.length === 0 ? <p className="meta">No notes.</p> : <ul className="space-y-2">{[...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt).map((n) => <li key={n.id} className="border-b border-rule pb-2"><div className="flex items-start justify-between gap-3"><div><p className="text-[0.9375rem] text-ink">{n.title || 'Untitled note'}{n.pinned ? ' (pinned)' : ''}</p><p className="meta">Updated by {n.updatedBy === data.me.id ? 'you' : data.me.partner.nickname}</p></div><button className="btn-link" onClick={() => openNote(n)}>Open</button></div></li>)}</ul>}
      </Disclosure>

      <BlockSheet key={`block-${sheet === 'block'}-${editBlock?.id ?? 'new'}-${date}`} open={sheet === 'block'} onClose={() => setSheet(null)} date={date} meId={meId} tracks={data.tracks.filter((t) => t.userId === meId)} block={editBlock} readOnly={!canEditBlock} onSaved={refresh} />
      <ClassSheet key={`class-${sheet === 'class'}-${editClass?.id ?? 'new'}`} open={sheet === 'class'} onClose={() => setSheet(null)} initial={editClass} onSaved={refresh} />
      <DeadlineSheet key={`deadline-${sheet === 'deadline'}-${editDeadline?.id ?? 'new'}`} open={sheet === 'deadline'} onClose={() => setSheet(null)} initial={editDeadline} selectedDate={date} onSaved={refresh} />
      <GoalSheet key={`goal-${sheet === 'goal'}-${editGoal?.id ?? 'new'}`} open={sheet === 'goal'} onClose={() => setSheet(null)} initial={editGoal} tracks={data.tracks.filter((t) => t.userId === meId)} readOnly={!canEditGoal} onSaved={refresh} />
      <NoteSheet key={`note-${sheet === 'note'}-${editNote?.id ?? 'new'}-${editNote?.version ?? 0}`} open={sheet === 'note'} onClose={() => setSheet(null)} initial={editNote} onSaved={refresh} />
    </div>
  )
}

import { DeadlineRow, GoalList, Disclosure } from './WeekParts'
