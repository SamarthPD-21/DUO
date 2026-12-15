'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Block, Deadline, Goal, Note, Slot, Week } from '@/lib/types'
import { api, isAbort } from '@/lib/client/api'
import { addDays, formatLongDate, mondayOf } from '@/lib/client/dates'
import { BlockSheet, ClassSheet, DeadlineSheet, GoalSheet } from './WeekSheets'
import { NoteSheet } from './WeekNoteSheet'
import { buildAgendaItems, DeadlineRow, GoalList, Disclosure } from './WeekParts'

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function nextDeadlineLabel(upcoming: Deadline[], today: string): string | null {
  if (upcoming.length === 0) return null
  const d = upcoming[0]
  const diff = Math.round((Date.parse(`${d.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000)
  if (diff === 0) return `Next deadline · ${d.title} today`
  if (diff === 1) return `Next deadline · ${d.title} tomorrow`
  return `Next deadline · ${d.title} in ${diff} days`
}

export function WeekPage({ initial, selectedDate, explicitDate = false }: { initial: Week; selectedDate: string; explicitDate?: boolean }) {
  const router = useRouter()
  const [data, setData] = useState(initial)
  const [date, setDate] = useState(selectedDate)
  const [who, setWho] = useState<'both' | 'samu' | 'sansu'>('both')
  const [msg, setMsg] = useState<string | null>(null)
  const [busyBlock, setBusyBlock] = useState<number | null>(null)
  const [sheet, setSheet] = useState<null | 'class' | 'deadline' | 'goal' | 'note' | 'block'>(null)
  // Editors work from the record as it was when opened. Refreshes never remount them, and a record
  // deleted elsewhere keeps its draft (the sheet offers save-as-new or discard instead).
  const [editClass, setEditClass] = useState<Slot | null>(null)
  const [editBlock, setEditBlock] = useState<Block | null>(null)
  const [editGoal, setEditGoal] = useState<Goal | null>(null)
  const [editDeadline, setEditDeadline] = useState<Deadline | null>(null)
  const [editNote, setEditNote] = useState<Note | null>(null)
  const [sheetDate, setSheetDate] = useState(selectedDate)
  const [loaded, setLoaded] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [deadlines, setDeadlines] = useState<Deadline[]>([])
  const [classes, setClasses] = useState<Slot[]>([])
  // Each opening of an editor gets a token; a late close from an earlier editor is ignored.
  const [editor, setEditor] = useState(0)
  const editorRef = useRef(0)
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
      if (!explicitDate && w.me.today !== data.me.today) {
        if (mondayOf(w.me.today) !== from) { router.refresh(); return }
        setDate(w.me.today)
      }
      setData(w); setNotes(n); setGoals(g); setDeadlines(d); setClasses(c); setLoaded(true); setMsg(null)
    } catch (err) {
      if (!isAbort(err)) setMsg('Couldn’t refresh. Showing the last saved data.')
    }
  }, [from, explicitDate, data.me.today, router])

  useEffect(() => {
    const t = window.setTimeout(() => { void refresh() }, 0)
    const onVis = () => { if (document.visibilityState === 'visible') void refresh() }
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 60000)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.clearTimeout(t); window.clearInterval(tick); document.removeEventListener('visibilitychange', onVis); req.current?.abort() }
  }, [refresh])

  const day = data.days.find((d) => d.date === date) ?? data.days[0]
  const meId = data.me.id
  const nameOf = useCallback((id: 'samu' | 'sansu') => (id === data.me.id ? 'You' : data.me.partner.nickname), [data.me.id, data.me.partner.nickname])
  const labelWho = useCallback((w: 'samu' | 'sansu' | 'both') => (w === 'both' ? 'Both' : nameOf(w)), [nameOf])

  const agendaItems = useMemo(() => {
    if (!day) return []
    return buildAgendaItems(day, who, tz, data.tracks, nameOf, labelWho)
  }, [day, who, tz, data.tracks, labelWho, nameOf])

  async function toggleBlock(b: Block) {
    if (b.date > today || b.userId !== meId) return
    setBusyBlock(b.id); setMsg(null)
    try { await api.updateBlock(b.id, { done: !b.done }); await refresh() }
    catch { setMsg('Couldn’t update block. Try again.') }
    finally { setBusyBlock(null) }
  }

  function openSheet(kind: NonNullable<typeof sheet>) { editorRef.current += 1; setEditor(editorRef.current); setSheet(kind) }
  const closeEditor = (token: number) => () => { if (editorRef.current === token) setSheet(null) }
  function openBlock(b: Block | null) { setEditBlock(b); setSheetDate(date); openSheet('block') }
  function openClass(c: Slot | null) { setEditClass(c); openSheet('class') }
  function openGoal(g: Goal | null) { setEditGoal(g); openSheet('goal') }
  function openDeadline(d: Deadline | null) { setEditDeadline(d); openSheet('deadline') }
  function openNote(n: Note | null) { setEditNote(n); openSheet('note') }

  // Live copies, looked up after each refresh. Lists are only trusted once they have loaded.
  const liveBlock = editBlock ? data.days.flatMap((d) => d.blocks).find((b) => b.id === editBlock.id) ?? null : null
  const liveGoal = editGoal ? goals.find((g) => g.id === editGoal.id) ?? null : null
  const blockGone = editBlock !== null && liveBlock === null
  const classGone = loaded && editClass !== null && !classes.some((c) => c.id === editClass.id)
  const goalGone = loaded && editGoal !== null && liveGoal === null
  const deadlineGone = loaded && editDeadline !== null && !deadlines.some((d) => d.id === editDeadline.id)
  const noteGone = loaded && editNote !== null && !notes.some((n) => n.id === editNote.id)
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, -7)}`)}>Previous week</button>
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${today}`)}>Today</button>
          <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, 7)}`)}>Next week</button>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[308px] grid-cols-7 gap-0">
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
        <div role="group" aria-label="Filter by person" className="inline-flex rounded-[6px] border border-rule bg-paper p-0.5">
          {(['both', 'samu', 'sansu'] as const).map((w) => (
            <button key={w} type="button" aria-pressed={who === w} onClick={() => setWho(w)}
              className={`min-h-[44px] rounded-[4px] px-3 text-[0.875rem] ${who === w ? 'bg-[#f0eee7] font-semibold text-ink' : 'font-normal text-graphite hover:text-ink'}`}>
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
            {agendaItems.map((it) => {
              const ownBlock = it.kind === 'Block' && it.block && it.block.userId === meId ? it.block : null
              const partnerDoneBlock = it.kind === 'Block' && it.block && it.block.userId !== meId && it.block.done
              return (
                <li key={it.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    {ownBlock ? (
                      <label className="flex h-[44px] w-[44px] shrink-0 items-center justify-center">
                        <span className="sr-only">{ownBlock.done ? `Mark ${ownBlock.title} as not done` : `Mark ${ownBlock.title} as done`}</span>
                        <input type="checkbox" checked={ownBlock.done} disabled={ownBlock.date > today || busyBlock === ownBlock.id} onChange={() => void toggleBlock(ownBlock)} className="h-5 w-5 rounded-[4px] border border-graphite accent-[#206149]" />
                      </label>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className={`text-[1rem] break-words ${it.block?.done ? 'text-graphite line-through' : 'text-ink'}`}>
                        <span className="meta mr-3 inline-block min-w-[6.25rem] tabular-nums">{it.end ? `${it.time}–${it.end}` : it.time}</span>
                        {partnerDoneBlock ? '✓ ' : ''}{it.title}
                      </p>
                      <p className="meta mt-0.5">{it.owner}{it.trackName ? ` · ${it.trackName}` : ''}{it.kind !== 'Class' && it.kind !== 'Block' ? ` · ${it.kind}` : ''}{it.overlap ? ' · Overlaps' : ''}</p>
                    </div>
                    {ownBlock ? <button type="button" className="btn-link min-w-[44px] justify-end shrink-0" onClick={() => openBlock(ownBlock)}>Edit</button> : null}
                    {it.kind === 'Class' && it.slot ? <button type="button" className="btn-link min-w-[44px] justify-end shrink-0" onClick={() => openClass(it.slot ?? null)}>Edit</button> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {msg ? <p role="alert" className="error-text">{msg}</p> : null}

      <Disclosure title="Classes" count={classes.length} actionLabel="Add class" onAction={() => openClass(null)}>
        {classes.length === 0 ? <p className="meta">No classes.</p> : <ul className="space-y-2">{[...classes].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start) || a.id - b.id).map((c) => <li key={c.id} className="flex items-start justify-between gap-3 border-b border-rule pb-2"><div className="min-w-0"><p className="text-[0.9375rem] text-ink break-words">{c.title} <span className="meta">· {WD[c.weekday - 1]} {c.start}–{c.end}</span></p><p className="meta">{labelWho(c.who)}{c.location ? ` · ${c.location}` : ''}</p></div><button type="button" className="btn-link min-w-[44px] justify-end shrink-0" onClick={() => openClass(c)}>Edit</button></li>)}</ul>}
      </Disclosure>

      <Disclosure title="Deadlines" count={deadlines.length} hint={nextDeadlineLabel(upcomingDeadlines, today)} actionLabel="Add deadline" onAction={() => openDeadline(null)}>
        {deadlines.length === 0 ? <p className="meta">No deadlines.</p> : (
          <div className="space-y-3">
            <ul className="space-y-2">{upcomingDeadlines.map((d) => <DeadlineRow key={d.id} d={d} labelWho={labelWho} onEdit={() => openDeadline(d)} />)}</ul>
            {pastDeadlines.length > 0 ? <details><summary className="flex min-h-[44px] cursor-pointer list-none items-center text-[0.875rem] font-semibold text-graphite">Past deadlines ({pastDeadlines.length})</summary><ul className="mt-2 space-y-2">{pastDeadlines.map((d) => <DeadlineRow key={d.id} d={d} labelWho={labelWho} onEdit={() => openDeadline(d)} />)}</ul></details> : null}
          </div>
        )}
      </Disclosure>

      <Disclosure title="Goals" count={goals.length} actionLabel="Add goal" onAction={() => openGoal(null)}>
        {goals.length === 0 ? <p className="meta">No goals.</p> : <GoalList goals={goals} meId={meId} tracks={data.tracks} nameOf={nameOf} onOpen={openGoal} />}
      </Disclosure>

      <Disclosure title="Shared notes" count={notes.length} actionLabel="Add note" onAction={() => openNote(null)}>
        {notes.length === 0 ? <p className="meta">No notes.</p> : <ul className="space-y-2">{[...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt).map((n) => <li key={n.id} className="border-b border-rule pb-2"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[0.9375rem] text-ink break-words">{n.title || 'Untitled note'}{n.pinned ? ' (pinned)' : ''}</p><p className="meta">Updated by {n.updatedBy === data.me.id ? 'you' : data.me.partner.nickname}</p></div><button type="button" className="btn-link min-w-[44px] justify-end shrink-0" onClick={() => openNote(n)}>Open</button></div></li>)}</ul>}
      </Disclosure>

      <BlockSheet key={`block-${sheet === 'block'}-${editBlock?.id ?? 'new'}-${editor}`} open={sheet === 'block'} onClose={closeEditor(editor)} date={sheetDate} today={today} timeZone={tz} meId={meId} tracks={data.tracks.filter((t) => t.userId === (editBlock?.userId ?? meId))} block={editBlock} missing={blockGone} readOnly={!canEditBlock} onSaved={refresh} />
      <ClassSheet key={`class-${sheet === 'class'}-${editClass?.id ?? 'new'}-${editor}`} open={sheet === 'class'} onClose={closeEditor(editor)} initial={editClass} missing={classGone} onSaved={refresh} />
      <DeadlineSheet key={`deadline-${sheet === 'deadline'}-${editDeadline?.id ?? 'new'}-${editor}`} open={sheet === 'deadline'} onClose={closeEditor(editor)} initial={editDeadline} missing={deadlineGone} selectedDate={date} onSaved={refresh} />
      <GoalSheet key={`goal-${sheet === 'goal'}-${editGoal?.id ?? 'new'}-${editor}`} open={sheet === 'goal'} onClose={closeEditor(editor)} initial={editGoal} live={liveGoal} missing={goalGone} tracks={data.tracks.filter((t) => t.userId === (editGoal?.userId ?? meId))} readOnly={!canEditGoal} onSaved={refresh} />
      <NoteSheet key={`note-${sheet === 'note'}-${editNote?.id ?? 'new'}-${editor}`} open={sheet === 'note'} onClose={closeEditor(editor)} initial={editNote} missing={noteGone} meId={meId} partnerName={data.me.partner.nickname} onSaved={refresh} />
    </div>
  )
}
