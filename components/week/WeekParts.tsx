'use client'

import { useState } from 'react'
import type { Agenda, Block, Deadline, Goal, Slot, Track, U } from '@/lib/types'

export type AgendaItem = {
  time: string; end?: string; sortStart: number; sortEnd: number
  title: string; owner: string; trackName?: string; who: 'samu' | 'sansu' | 'both'
  participants: U[]; kind: 'Deadline' | 'Goal' | 'Class' | 'Block' | 'Contest'
  id: string; block?: Block; slot?: Slot; overlap: boolean; continuation?: boolean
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

export function buildAgendaItems(
  day: Agenda,
  who: 'both' | U,
  tz: string,
  tracks: Track[],
  nameOf: (id: U) => string,
  labelWho: (w: 'samu' | 'sansu' | 'both') => string,
): AgendaItem[] {
  const ownerFilter = (w: 'samu' | 'sansu' | 'both') => (who === 'both' ? true : w === 'both' || w === who)
  const items: AgendaItem[] = []
  for (const d of day.deadlines) if (ownerFilter(d.who)) items.push({ time: '—', sortStart: -1, sortEnd: -1, title: `${d.title}${d.isEstimate ? ' (estimated)' : ''}`, owner: labelWho(d.who), who: d.who, participants: d.who === 'both' ? ['samu', 'sansu'] : [d.who], kind: 'Deadline', id: `d-${d.id}`, overlap: false })
  for (const g of day.goals) if (ownerFilter(g.userId)) items.push({ time: '—', sortStart: -1, sortEnd: -1, title: g.title, owner: nameOf(g.userId), who: g.userId, participants: [g.userId], kind: 'Goal', id: `g-${g.id}`, overlap: false })
  for (const c of day.classes) if (ownerFilter(c.who)) items.push({ time: c.start, end: c.end, sortStart: minutes(c.start), sortEnd: minutes(c.end), title: `${c.title}${c.location ? ` · ${c.location}` : ''}`, owner: labelWho(c.who), who: c.who, participants: c.who === 'both' ? ['samu', 'sansu'] : [c.who], kind: 'Class', id: `c-${c.id}`, slot: c, overlap: false })
  for (const b of day.blocks) if (ownerFilter(b.userId)) {
    const trackName = b.trackId ? tracks.find((t) => t.id === b.trackId && t.userId === b.userId)?.name : undefined
    items.push({ time: b.start, end: b.end, sortStart: minutes(b.start), sortEnd: minutes(b.end), title: b.title, owner: nameOf(b.userId), trackName, who: b.userId, participants: [b.userId], kind: 'Block', id: `b-${b.id}`, block: b, overlap: false })
  }
  for (const c of day.contests) {
    const visible = who === 'both' ? c.going : c.going.filter((id) => id === who)
    if (visible.length === 0) continue
    const start = localParts(c.startsAt, tz)
    const end = localParts(c.startsAt + c.durationS * 1000, tz)
    const startsToday = start.date === day.date
    const endsToday = end.date === day.date
    const time = startsToday ? start.time : '00:00'
    const endTime = c.durationS === 0 ? undefined : (endsToday ? end.time : '24:00')
    const cont = !startsToday
    const owner = visible.length === 2 ? 'Both' : nameOf(visible[0])
    items.push({ time, end: endTime, sortStart: minutes(time), sortEnd: endTime === undefined ? minutes(time) : endTime === '24:00' ? 1440 : minutes(endTime), title: `${c.name}${cont ? ' (continues)' : ''}`, owner, who: visible.length === 2 ? 'both' : visible[0], participants: visible, kind: 'Contest', id: `k-${c.id}`, overlap: false, continuation: cont })
  }
  const kindRank: Record<AgendaItem['kind'], number> = { Deadline: 0, Goal: 1, Class: 2, Block: 3, Contest: 4 }
  items.sort((a, b) => (a.time === '—' ? -1 : a.sortStart) - (b.time === '—' ? -1 : b.sortStart) || kindRank[a.kind] - kindRank[b.kind] || a.id.localeCompare(b.id))
  return items.map((it, idx) => {
    let overlap = false
    if (it.sortStart >= 0 && it.sortEnd > it.sortStart) {
      for (let j = 0; j < items.length; j++) {
        if (j === idx) continue
        const o = items[j]
        if (o.sortStart >= 0 && o.sortEnd > o.sortStart && it.sortStart < o.sortEnd && o.sortStart < it.sortEnd && it.participants.some((p) => o.participants.includes(p))) { overlap = true; break }
      }
    }
    return { ...it, overlap }
  })
}

export function DeadlineRow({ d, labelWho, onEdit }: { d: Deadline; labelWho: (w: Deadline['who']) => string; onEdit: () => void }) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-rule pb-2">
      <div className="min-w-0">
        <p className="text-[0.9375rem] text-ink break-words">{d.title}{d.isEstimate ? ' (estimated)' : ''}</p>
        <p className="meta">{d.date} · {labelWho(d.who)}</p>
      </div>
      <button type="button" className="btn-link min-w-[44px] justify-end shrink-0" onClick={onEdit}>Edit</button>
    </li>
  )
}

export function GoalList({ goals, meId, tracks, nameOf, onOpen }: { goals: Goal[]; meId: U; tracks: { id: number; userId: string; name: string }[]; nameOf: (id: U) => string; onOpen: (g: Goal) => void }) {
  const mine = goals.filter((g) => g.userId === meId)
  const theirs = goals.filter((g) => g.userId !== meId)
  return (
    <div className="space-y-4">
      <GoalGroup title="Your goals" goals={mine} tracks={tracks} onOpen={onOpen} empty="No goals yet." />
      <GoalGroup title={`${nameOf(theirs[0]?.userId ?? (meId === 'samu' ? 'sansu' : 'samu'))}'s goals`} goals={theirs} tracks={tracks} onOpen={onOpen} empty="No goals yet." />
    </div>
  )
}

function GoalGroup({ title, goals, tracks, onOpen, empty }: { title: string; goals: Goal[]; tracks: { id: number; userId: string; name: string }[]; onOpen: (g: Goal) => void; empty: string }) {
  const byTrack = new Map<string, Goal[]>()
  for (const g of goals) {
    const track = g.trackId ? tracks.find((t) => t.id === g.trackId && t.userId === g.userId)?.name ?? 'Track' : 'No track'
    const list = byTrack.get(track) ?? []
    list.push(g)
    byTrack.set(track, list)
  }
  const groups = [...byTrack.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  return (
    <div className="space-y-2">
      <p className="meta font-semibold">{title}</p>
      {goals.length === 0 ? <p className="meta">{empty}</p> : groups.map(([track, items]) => (
        <div key={track} className="space-y-1">
          <p className="text-[0.8125rem] text-graphite">{track}</p>
          <ul className="space-y-2">
            {[...items].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.id - b.id).map((g) => {
              const done = g.milestones.filter((m) => m.done).length
              return (
                <li key={g.id} className="border-b border-rule pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[0.9375rem] text-ink break-words">{g.title}</p>
                      <p className="meta">{g.status}{g.targetDate ? ` · ${g.targetDate}` : ''}{g.milestones.length ? ` · ${done}/${g.milestones.length} milestones` : ''}</p>
                    </div>
                    <button type="button" className="btn-link min-w-[44px] justify-end shrink-0" onClick={() => onOpen(g)}>Open</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function Disclosure({ title, count, hint, actionLabel, onAction, children }: {
  title: string
  count?: number
  hint?: string | null
  actionLabel: string
  onAction: () => void
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <details className="border-t border-rule pt-3" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-2">
        <span className="min-w-0">
          <span className="block text-[1.125rem] leading-6 font-semibold text-ink">
            {title}{typeof count === 'number' && count > 0 ? ` · ${count}` : ''}
          </span>
          {hint ? <span className="meta block">{hint}</span> : null}
        </span>
        <span className="meta shrink-0">{open ? 'Hide' : 'Show'}</span>
      </summary>
      <div className="mt-3 space-y-3">
        <button type="button" className="btn-ghost" onClick={onAction}>{actionLabel}</button>
        {children}
      </div>
    </details>
  )
}
