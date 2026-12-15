'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Block, Deadline, Goal, Note, Slot, Week } from '@/lib/types'
import { api } from '@/lib/client/api'
import { addDays, formatLongDate, mondayOf } from '@/lib/client/dates'
import { BlockSheet, ClassSheet, DeadlineSheet, GoalSheet, NoteSheet } from './WeekSheets'

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type AgendaItem = {
  time: string
  end?: string
  title: string
  owner: string
  kind: 'Deadline' | 'Goal' | 'Class' | 'Block' | 'Contest'
  id: string
  block?: Block
  slot?: Slot
  overlap: boolean
}

export function WeekPage({ initial, selectedDate }: { initial: Week; selectedDate: string }) {
  const router = useRouter()
  const [data, setData] = useState(initial)
  const [date, setDate] = useState(selectedDate)
  const [who, setWho] = useState<'both' | 'samu' | 'sansu'>('both')
  const [msg, setMsg] = useState<string | null>(null)
  const [sheet, setSheet] = useState<null | 'class' | 'deadline' | 'goal' | 'note' | 'block'>(null)
  const [editClass, setEditClass] = useState<Slot | null>(null)
  const [editBlock, setEditBlock] = useState<Block | null>(null)
  const [editGoal, setEditGoal] = useState<Goal | null>(null)
  const [editDeadline, setEditDeadline] = useState<Deadline | null>(null)
  const [editNote, setEditNote] = useState<Note | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [deadlines, setDeadlines] = useState<Deadline[]>([])
  const [classes, setClasses] = useState<Slot[]>([])


  const from = data.days[0]?.date ?? mondayOf(selectedDate)
  async function refresh() {
    try {
      const [w, n, g, d, c] = await Promise.all([api.week(from), api.notes(), api.goals(), api.deadlines(), api.classes()])
      setData(w); setNotes(n); setGoals(g); setDeadlines(d); setClasses(c)
    } catch { setMsg('Couldn’t refresh. Showing the last saved data.') }
  }
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [w, n, g, d, c] = await Promise.all([api.week(from), api.notes(), api.goals(), api.deadlines(), api.classes()])
        if (!alive) return
        setData(w); setNotes(n); setGoals(g); setDeadlines(d); setClasses(c)
      } catch { if (alive) setMsg('Couldn’t refresh. Showing the last saved data.') }
    })()
    return () => { alive = false }
  }, [from])

  const day = data.days.find(d => d.date === date) ?? data.days[0]
  const nameOf = (id: 'samu' | 'sansu') => (id === data.me.id ? 'You' : data.me.partner.nickname)
  const labelWho = (w: 'samu' | 'sansu' | 'both') => (w === 'both' ? 'Both' : nameOf(w))
  const agendaItems = useMemo(() => {
    const ownerName = (id: 'samu' | 'sansu') => (id === data.me.id ? 'You' : data.me.partner.nickname)
    const whoLabel = (w: 'samu' | 'sansu' | 'both') => (w === 'both' ? 'Both' : ownerName(w))
    if (!day) return [] as AgendaItem[]
    const ownerFilter = (w: 'samu' | 'sansu' | 'both') => who === 'both' ? true : w === 'both' || w === who
    const items: AgendaItem[] = []
    for (const d of day.deadlines) if (ownerFilter(d.who)) items.push({ time: '—', title: `${d.title}${d.isEstimate ? ' (estimated)' : ''}`, owner: whoLabel(d.who), kind: 'Deadline', id: `d-${d.id}`, overlap: false })
    for (const g of day.goals) if (ownerFilter(g.userId)) items.push({ time: '—', title: g.title, owner: g.userId === data.me.id ? 'You' : ownerName(g.userId), kind: 'Goal', id: `g-${g.id}`, overlap: false })
    for (const c of day.classes) if (ownerFilter(c.who)) items.push({ time: c.start, end: c.end, title: `${c.title}${c.location ? ` · ${c.location}` : ''}`, owner: whoLabel(c.who), kind: 'Class', id: `c-${c.id}`, slot: c, overlap: false })
    for (const b of day.blocks) if (ownerFilter(b.userId)) items.push({ time: b.start, end: b.end, title: b.title, owner: b.userId === data.me.id ? 'You' : ownerName(b.userId), kind: 'Block', id: `b-${b.id}`, block: b, overlap: false })
    for (const c of day.contests) items.push({ time: new Date(c.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), title: c.name, owner: c.going.length ? c.going.map((id) => ownerName(id)).join(', ') : 'Contest', kind: 'Contest', id: `k-${c.id}`, overlap: false })
    items.sort((a, b) => (a.time === '—' ? -1 : b.time === '—' ? 1 : a.time.localeCompare(b.time)) || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id))
    return items.map((it, idx) => {
      let overlap = false
      if (it.time !== '—' && it.end) {
        for (let j = 0; j < items.length; j++) {
          if (j === idx) continue
          const o = items[j]
          if (o.time === '—' || !o.end) continue
          if (it.time < o.end && o.time < it.end && (it.owner === o.owner || it.owner === 'Both' || o.owner === 'Both')) { overlap = true; break }
        }
      }
      return { ...it, overlap }
    })
  }, [day, who, data.me.id, data.me.partner.nickname])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">Week</h1>
        <p className="mt-1 text-[0.875rem] text-graphite">A shared plan for the week.</p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, -7)}`)}>Previous week</button>
          <button type="button" className="btn-ghost" onClick={() => router.push('/week')}>Today</button>
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, 7)}`)}>Next week</button>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[340px] grid-cols-7 gap-1">
            {data.days.map((d, i) => {
              const selected = d.date === date
              return (
                <button key={d.date} type="button" onClick={() => { setDate(d.date); router.replace(`/week?date=${d.date}`) }}
                  className={`min-h-[44px] border-b-2 px-1 py-2 text-center ${selected ? 'border-pine text-pine' : 'border-transparent text-graphite'}`}>
                  <span className="block text-[0.75rem] leading-4">{WD[i]}</span>
                  <span className="block text-[1rem] font-semibold tabular-nums">{d.date.slice(8)}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex gap-2">
          {(['both', 'samu', 'sansu'] as const).map(w => (
            <button key={w} type="button" className={`min-h-[44px] border px-3 text-[0.875rem] font-semibold ${who === w ? 'border-pine text-pine' : 'border-graphite text-graphite'}`} onClick={() => setWho(w)}>
              {w === 'both' ? 'Both' : w === data.me.id ? 'You' : data.me.partner.nickname}
            </button>
          ))}
        </div>
      </div>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">{formatLongDate(date)}</h2>
          <button type="button" className="btn-primary" onClick={() => { setEditBlock(null); setSheet('block') }}>Add block</button>
        </div>
        {agendaItems.length === 0 ? <p className="meta">No plans for this day.</p> : (
          <ul className="divide-y divide-rule border-y border-rule">
            {agendaItems.map(it => (
              <li key={it.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[1rem] text-ink break-words"><span className="meta mr-3 inline-block min-w-[3.25rem] tabular-nums">{it.time}</span>{it.title}</p>
                    <p className="meta mt-0.5">{it.owner}{it.kind !== 'Class' && it.kind !== 'Block' ? ` · ${it.kind}` : ''}{it.overlap ? ' · Overlaps' : ''}</p>
                  </div>
                  {it.kind === 'Block' && it.block ? <button className="btn-link" onClick={() => { setEditBlock(it.block ?? null); setSheet('block') }}>Edit</button> : null}
                  {it.kind === 'Class' && it.slot ? <button className="btn-link" onClick={() => { setEditClass(it.slot ?? null); setSheet('class') }}>Edit</button> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {msg ? <p role="alert" className="error-text">{msg}</p> : null}
      <hr className="rule" />

      <Disclosure title="Classes" actionLabel="Add class" onAction={() => { setEditClass(null); setSheet('class') }}>
        {classes.length === 0 ? <p className="meta">No classes.</p> : <ul className="space-y-2">{classes.map(c => <li key={c.id} className="flex items-start justify-between gap-3 border-b border-rule pb-2"><div><p className="text-[0.9375rem] text-ink">{c.title} <span className="meta">· {WD[c.weekday - 1]} {c.start}-{c.end}</span></p><p className="meta">{labelWho(c.who)}{c.location ? ` · ${c.location}` : ''}</p></div><button className="btn-link" onClick={() => { setEditClass(c); setSheet('class') }}>Edit</button></li>)}</ul>}
      </Disclosure>
      <Disclosure title="Deadlines" actionLabel="Add deadline" onAction={() => { setEditDeadline(null); setSheet('deadline') }}>
        {deadlines.length === 0 ? <p className="meta">No deadlines.</p> : <ul className="space-y-2">{[...deadlines].sort((a, b) => a.date.localeCompare(b.date)).map(d => <li key={d.id} className="flex items-start justify-between gap-3 border-b border-rule pb-2"><div><p className="text-[0.9375rem] text-ink">{d.title}{d.isEstimate ? ' (estimated)' : ''}</p><p className="meta">{d.date} · {labelWho(d.who)}</p></div><button className="btn-link" onClick={() => { setEditDeadline(d); setSheet('deadline') }}>Edit</button></li>)}</ul>}
      </Disclosure>
      <Disclosure title="Goals" actionLabel="Add goal" onAction={() => { setEditGoal(null); setSheet('goal') }}>
        {goals.length === 0 ? <p className="meta">No goals.</p> : <ul className="space-y-2">{goals.map(g => <li key={g.id} className="border-b border-rule pb-2"><div className="flex items-start justify-between gap-3"><div><p className="text-[0.9375rem] text-ink">{g.title}</p><p className="meta">{g.userId === data.me.id ? 'You' : data.me.partner.nickname} · {g.status}{g.targetDate ? ` · ${g.targetDate}` : ''}</p></div><button className="btn-link" onClick={() => { setEditGoal(g); setSheet('goal') }}>Edit</button></div></li>)}</ul>}
      </Disclosure>
      <Disclosure title="Shared notes" actionLabel="Add note" onAction={() => { setEditNote(null); setSheet('note') }}>
        {notes.length === 0 ? <p className="meta">No notes.</p> : <ul className="space-y-2">{[...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt).map(n => <li key={n.id} className="border-b border-rule pb-2"><div className="flex items-start justify-between gap-3"><div><p className="text-[0.9375rem] text-ink">{n.title || 'Untitled note'}{n.pinned ? ' (pinned)' : ''}</p><p className="meta">Updated by {n.updatedBy === data.me.id ? 'you' : data.me.partner.nickname}</p></div><button className="btn-link" onClick={() => { setEditNote(n); setSheet('note') }}>Open</button></div></li>)}</ul>}
      </Disclosure>

      <BlockSheet key={`block-${sheet==='block'}-${editBlock?.id ?? 'new'}-${date}`} open={sheet === 'block'} onClose={() => setSheet(null)} date={date} meId={data.me.id} tracks={data.tracks.filter(t => t.userId === data.me.id)} block={editBlock} onSaved={refresh} />
      <ClassSheet key={`class-${sheet==='class'}-${editClass?.id ?? 'new'}`} open={sheet === 'class'} onClose={() => setSheet(null)} initial={editClass} onSaved={refresh} />
      <DeadlineSheet key={`deadline-${sheet==='deadline'}-${editDeadline?.id ?? 'new'}`} open={sheet === 'deadline'} onClose={() => setSheet(null)} initial={editDeadline} onSaved={refresh} />
      <GoalSheet key={`goal-${sheet==='goal'}-${editGoal?.id ?? 'new'}`} open={sheet === 'goal'} onClose={() => setSheet(null)} initial={editGoal} tracks={data.tracks.filter(t => t.userId === data.me.id)} onSaved={refresh} />
      <NoteSheet key={`note-${sheet==='note'}-${editNote?.id ?? 'new'}`} open={sheet === 'note'} onClose={() => setSheet(null)} initial={editNote} onSaved={refresh} />
    </div>
  )
}

function Disclosure({ title, actionLabel, onAction, children }: { title: string; actionLabel: string; onAction: () => void; children: React.ReactNode }) {
  return (
    <details className="border-t border-rule pt-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-2">
        <span className="text-[1.125rem] leading-6 font-semibold text-ink">{title}</span>
        <span className="meta">Show</span>
      </summary>
      <div className="mt-3 space-y-3">
        <button type="button" className="btn-ghost" onClick={onAction}>{actionLabel}</button>
        {children}
      </div>
    </details>
  )
}
