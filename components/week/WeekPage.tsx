'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import type { Block, Deadline, Goal, Note, Slot, U, Week } from '@/lib/types'
import { api } from '@/lib/client/api'
import { formatLongDate } from '@/lib/client/dates'
import { BlockSheet } from './BlockSheet'
import { ClassSheet } from './ClassSheet'
import { DayAgenda } from './DayAgenda'
import { DeadlineSheet } from './DeadlineSheet'
import { Disclosure } from './Disclosure'
import { GoalList } from './GoalList'
import { GoalSheet } from './GoalSheet'
import { NoteSheet } from './WeekNoteSheet'
import { buildAgendaItems } from './weekAgenda'
import { ClassList, DeadlineList, NoteList } from './WeekLists'
import { WeekNav, type WhoFilter } from './WeekNav'
import { useWeekData } from './useWeekData'

type SheetKind = 'class' | 'deadline' | 'goal' | 'note' | 'block'

function nextDeadlineLabel(upcoming: Deadline[], today: string): string | null {
  if (upcoming.length === 0) return null
  const d = upcoming[0]
  const diff = Math.round((Date.parse(`${d.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000)
  if (diff === 0) return `Next deadline · ${d.title} today`
  if (diff === 1) return `Next deadline · ${d.title} tomorrow`
  return `Next deadline · ${d.title} in ${diff} days`
}

export function WeekPage({ initial, selectedDate, explicitDate = false }: {
  initial: Week
  selectedDate: string
  explicitDate?: boolean
}) {
  const { data, from, date, setDate, msg, setMsg, loaded, notes, goals, deadlines, classes, refresh } =
    useWeekData(initial, selectedDate, explicitDate)
  const [who, setWho] = useState<WhoFilter>('both')
  const [busyBlock, setBusyBlock] = useState<number | null>(null)
  const [sheet, setSheet] = useState<SheetKind | null>(null)
  // Editors work from the record as it was when opened. Refreshes never remount them, and a record
  // deleted elsewhere keeps its draft (the sheet offers save-as-new or discard instead).
  const [editClass, setEditClass] = useState<Slot | null>(null)
  const [editBlock, setEditBlock] = useState<Block | null>(null)
  const [editGoal, setEditGoal] = useState<Goal | null>(null)
  const [editDeadline, setEditDeadline] = useState<Deadline | null>(null)
  const [editNote, setEditNote] = useState<Note | null>(null)
  const [sheetDate, setSheetDate] = useState(selectedDate)
  // Each opening of an editor gets a token; a late close from an earlier editor is ignored.
  const [editor, setEditor] = useState(0)
  const editorRef = useRef(0)

  const today = data.me.today
  const tz = data.me.timeZone
  const day = data.days.find((d) => d.date === date) ?? data.days[0]
  const meId = data.me.id
  const nameOf = useCallback(
    (id: U) => (id === data.me.id ? 'You' : data.me.partner.nickname),
    [data.me.id, data.me.partner.nickname],
  )
  const labelWho = useCallback((w: WhoFilter) => (w === 'both' ? 'Both' : nameOf(w)), [nameOf])
  const tracksOf = (owner: U) => data.tracks.filter((t) => t.userId === owner)

  const agendaItems = useMemo(() => {
    if (!day) return []
    return buildAgendaItems(day, who, tz, data.tracks, nameOf, labelWho)
  }, [day, who, tz, data.tracks, labelWho, nameOf])

  async function toggleBlock(b: Block) {
    if (b.date > today || b.userId !== meId) return
    setBusyBlock(b.id)
    setMsg(null)
    try {
      await api.updateBlock(b.id, { done: !b.done })
      await refresh()
    } catch {
      setMsg('Couldn’t update block. Try again.')
    } finally {
      setBusyBlock(null)
    }
  }

  function openSheet(kind: SheetKind) {
    editorRef.current += 1
    setEditor(editorRef.current)
    setSheet(kind)
  }
  const closeEditor = (token: number) => () => {
    if (editorRef.current === token) setSheet(null)
  }
  function openBlock(b: Block | null) {
    setEditBlock(b)
    setSheetDate(date)
    openSheet('block')
  }
  function openClass(c: Slot | null) {
    setEditClass(c)
    openSheet('class')
  }
  function openGoal(g: Goal | null) {
    setEditGoal(g)
    openSheet('goal')
  }
  function openDeadline(d: Deadline | null) {
    setEditDeadline(d)
    openSheet('deadline')
  }
  function openNote(n: Note | null) {
    setEditNote(n)
    openSheet('note')
  }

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
  const upcomingDeadlines = deadlines
    .filter((d) => d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const pastDeadlines = deadlines
    .filter((d) => d.date < today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold text-ink">Week</h1>
        <p className="mt-1 text-[0.875rem] text-graphite">A shared plan for the week.</p>
      </div>

      <WeekNav
        days={data.days}
        from={from}
        today={today}
        date={date}
        onDate={setDate}
        who={who}
        onWho={setWho}
        labelWho={labelWho}
      />

      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">{formatLongDate(date)}</h2>
          <button type="button" className="btn-primary" onClick={() => openBlock(null)}>Add block</button>
        </div>
        <DayAgenda
          items={agendaItems}
          meId={meId}
          today={today}
          busyBlock={busyBlock}
          onToggleBlock={(b) => void toggleBlock(b)}
          onEditBlock={openBlock}
          onEditClass={openClass}
        />
      </section>

      {msg ? <p role="alert" className="error-text">{msg}</p> : null}

      <Disclosure title="Classes" count={classes.length} actionLabel="Add class" onAction={() => openClass(null)}>
        <ClassList classes={classes} labelWho={labelWho} onEdit={openClass} />
      </Disclosure>

      <Disclosure
        title="Deadlines"
        count={deadlines.length}
        hint={nextDeadlineLabel(upcomingDeadlines, today)}
        actionLabel="Add deadline"
        onAction={() => openDeadline(null)}
      >
        <DeadlineList upcoming={upcomingDeadlines} past={pastDeadlines} labelWho={labelWho} onEdit={openDeadline} />
      </Disclosure>

      <Disclosure title="Goals" count={goals.length} actionLabel="Add goal" onAction={() => openGoal(null)}>
        {goals.length === 0 ? (
          <p className="meta">No goals.</p>
        ) : (
          <GoalList goals={goals} meId={meId} tracks={data.tracks} nameOf={nameOf} onOpen={openGoal} />
        )}
      </Disclosure>

      <Disclosure title="Shared notes" count={notes.length} actionLabel="Add note" onAction={() => openNote(null)}>
        <NoteList notes={notes} meId={meId} partnerName={data.me.partner.nickname} onOpen={openNote} />
      </Disclosure>

      <BlockSheet
        key={`block-${sheet === 'block'}-${editBlock?.id ?? 'new'}-${editor}`}
        open={sheet === 'block'}
        onClose={closeEditor(editor)}
        date={sheetDate}
        today={today}
        timeZone={tz}
        tracks={tracksOf(editBlock?.userId ?? meId)}
        block={editBlock}
        missing={blockGone}
        readOnly={!canEditBlock}
        onSaved={refresh}
      />
      <ClassSheet
        key={`class-${sheet === 'class'}-${editClass?.id ?? 'new'}-${editor}`}
        open={sheet === 'class'}
        onClose={closeEditor(editor)}
        initial={editClass}
        missing={classGone}
        onSaved={refresh}
      />
      <DeadlineSheet
        key={`deadline-${sheet === 'deadline'}-${editDeadline?.id ?? 'new'}-${editor}`}
        open={sheet === 'deadline'}
        onClose={closeEditor(editor)}
        initial={editDeadline}
        missing={deadlineGone}
        selectedDate={date}
        onSaved={refresh}
      />
      <GoalSheet
        key={`goal-${sheet === 'goal'}-${editGoal?.id ?? 'new'}-${editor}`}
        open={sheet === 'goal'}
        onClose={closeEditor(editor)}
        initial={editGoal}
        live={liveGoal}
        missing={goalGone}
        tracks={tracksOf(editGoal?.userId ?? meId)}
        readOnly={!canEditGoal}
        onSaved={refresh}
      />
      <NoteSheet
        key={`note-${sheet === 'note'}-${editNote?.id ?? 'new'}-${editor}`}
        open={sheet === 'note'}
        onClose={closeEditor(editor)}
        initial={editNote}
        missing={noteGone}
        meId={meId}
        partnerName={data.me.partner.nickname}
        onSaved={refresh}
      />
    </div>
  )
}
