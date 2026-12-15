'use client'

import { useState } from 'react'
import type { Block, BlockIn, ClassIn, Deadline, DeadlineIn, Goal, GoalIn, Slot, Step } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { GoneNotice } from '@/components/ui/GoneNotice'
import { changedFields } from '@/components/ui/changes'

const em = (e: unknown) => (e instanceof ApiError && e.code === 'conflict' ? 'This changed somewhere else. Reload and try again.' : 'Couldn’t save. Try again.')
const isMissing = (e: unknown) => e instanceof ApiError && e.code === 'missing'

function addMin(t: string, m: number) {
  const [hh, mm] = t.split(':').map(Number)
  const total = hh * 60 + mm + m
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total))
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
}

function defaultStart(date: string, today: string, timeZone: string) {
  if (date !== today) return '09:00'
  const hourStr = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(new Date())
  const hh = Number(hourStr)
  if (!Number.isFinite(hh) || hh >= 23) return '09:00'
  return `${String(hh + 1).padStart(2, '0')}:00`
}

/** Trim the single-line text fields of a patch, leaving everything else as typed. */
function trimmed<T extends object>(patch: Partial<T>, keys: (keyof T)[]): Partial<T> {
  const out: Partial<T> = { ...patch }
  for (const k of keys) {
    const v = out[k]
    if (typeof v === 'string') out[k] = v.trim() as T[keyof T]
  }
  return out
}

/**
 * Shared save flow for editors of existing records: send only changed fields, and when the record
 * has been deleted elsewhere keep the draft and switch to the "save as new / discard" choice.
 */
function useEditor() {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [gone, setGone] = useState(false)
  async function attempt(fn: () => Promise<void>, fail: (e: unknown) => string = em) {
    setBusy(true)
    setErr(null)
    try {
      await fn()
    } catch (e) {
      if (isMissing(e)) setGone(true)
      else setErr(fail(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, err, setErr, gone, attempt }
}

type BlockDraft = BlockIn & { done: boolean }

export function BlockSheet({ open, onClose, date, today, timeZone, tracks, block, missing = false, readOnly = false, onSaved }: {
  open: boolean; onClose: () => void; date: string; today: string; timeZone: string; meId: string
  tracks: { id: number; name: string }[]; block: Block | null; missing?: boolean; readOnly?: boolean; onSaved: () => Promise<void>
}) {
  const [title, setTitle] = useState(block?.title ?? '')
  const [start, setStart] = useState(() => block?.start ?? defaultStart(date, today, timeZone))
  const [end, setEnd] = useState(() => block?.end ?? addMin(defaultStart(date, today, timeZone), 30))
  const [kind, setKind] = useState<BlockIn['kind']>(block?.kind ?? 'focus')
  const [trackId, setTrackId] = useState(block?.trackId ? String(block.trackId) : '')
  const [d, setD] = useState(block?.date ?? date)
  const [done, setDone] = useState(block?.done ?? false)
  const [confirm, setConfirm] = useState(false)
  const ed = useEditor()
  const gone = Boolean(block) && (missing || ed.gone)
  const canComplete = d <= today

  const fields = (): BlockIn => ({ date: d, start, end, title, trackId: trackId ? Number(trackId) : null, kind })
  const finish = async () => { await onSaved(); onClose() }
  const saveAsNew = () => ed.attempt(async () => {
    await api.createBlock({ ...fields(), title: title.trim() })
    await finish()
  })

  return (
    <Sheet open={open} title={block ? (readOnly ? 'Block' : 'Edit block') : 'Add block'} onClose={onClose} busy={ed.busy}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault()
        if (readOnly || gone) return
        await ed.attempt(async () => {
          if (block) {
            const base: BlockDraft = { date: block.date, start: block.start, end: block.end, title: block.title, trackId: block.trackId, kind: block.kind, done: block.done }
            const patch = trimmed<BlockDraft>(changedFields(base, { ...fields(), done: canComplete ? done : false }), ['title'])
            if (Object.keys(patch).length > 0) await api.updateBlock(block.id, patch)
          } else {
            await api.createBlock({ ...fields(), title: title.trim() })
          }
          await finish()
        })
      }}>
        {gone ? <GoneNotice what="block" moved busy={ed.busy} canSave={!readOnly} onSaveAsNew={() => void saveAsNew()} onDiscard={onClose} /> : null}
        <div><label className="field-label" htmlFor="b-title">Title</label><input id="b-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80} disabled={readOnly} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="b-start">Start</label><input id="b-start" type="time" className="field" value={start} onChange={(e) => setStart(e.target.value)} disabled={readOnly} /></div>
          <div><label className="field-label" htmlFor="b-end">End</label><input id="b-end" type="time" className="field" value={end} onChange={(e) => setEnd(e.target.value)} disabled={readOnly} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="b-date">Date</label><input id="b-date" type="date" className="field" value={d} onChange={(e) => setD(e.target.value)} disabled={readOnly} /></div>
          <div>
            <label className="field-label" htmlFor="b-kind">Kind</label>
            <select id="b-kind" className="field" value={kind} onChange={(e) => setKind(e.target.value as BlockIn['kind'])} disabled={readOnly}>
              <option value="focus">Focus</option><option value="dsa">Practice</option><option value="class">Class</option><option value="other">Other</option>
            </select>
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="b-track">Track</label>
          <select id="b-track" className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)} disabled={readOnly}>
            <option value="">No track</option>
            {tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        {block && !gone ? (
          <label className="flex min-h-[44px] items-center gap-3">
            <input type="checkbox" checked={canComplete ? done : false} onChange={(e) => setDone(e.target.checked)} disabled={readOnly || !canComplete} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" />
            <span>Done</span>
          </label>
        ) : null}
        {block && !canComplete ? <p className="meta">Future blocks can be planned now and completed on that day.</p> : null}
        {ed.err ? <p role="alert" className="error-text">{ed.err}</p> : null}
        {!gone ? (
          <div className="sheet-actions">
            {!readOnly ? <button className="btn-primary" type="submit" disabled={ed.busy || !title.trim()}>{ed.busy ? 'Saving…' : 'Save'}</button> : null}
            {block && !readOnly ? <button type="button" className="btn-ghost !border-clay !text-clay" disabled={ed.busy} onClick={() => setConfirm(true)}>Delete</button> : null}
            {readOnly ? <p className="meta">You can view this block, but only the owner can change it.</p> : null}
          </div>
        ) : null}
      </form>
      <ConfirmDialog open={confirm} title="Delete this block?" description="This removes the block from the plan." confirmLabel="Delete block" onCancel={() => setConfirm(false)} onConfirm={() => {
        if (!block) return
        setConfirm(false)
        void ed.attempt(async () => {
          try { await api.deleteBlock(block.id) } catch (e) { if (!isMissing(e)) throw e }
          await finish()
        })
      }} />
    </Sheet>
  )
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function ClassSheet({ open, onClose, initial, missing = false, onSaved }: { open: boolean; onClose: () => void; initial: Slot | null; missing?: boolean; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [weekday, setWeekday] = useState(initial?.weekday ?? 1)
  const [start, setStart] = useState(initial?.start ?? '09:00')
  const [end, setEnd] = useState(initial?.end ?? '10:00')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [who, setWho] = useState<ClassIn['who']>(initial?.who ?? 'both')
  const [note, setNote] = useState(initial?.note ?? '')
  const [confirm, setConfirm] = useState(false)
  const ed = useEditor()
  const gone = Boolean(initial) && (missing || ed.gone)

  const fields = (): ClassIn => ({ title, weekday, start, end, location, who, note })
  const clean = (c: ClassIn): ClassIn => ({ ...c, title: c.title.trim(), location: c.location.trim(), note: c.note.trim() })
  const finish = async () => { await onSaved(); onClose() }
  const saveAsNew = () => ed.attempt(async () => { await api.createClass(clean(fields())); await finish() })

  return (
    <Sheet open={open} title={initial ? 'Edit class' : 'Add class'} onClose={onClose} busy={ed.busy}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault()
        if (gone) return
        await ed.attempt(async () => {
          if (initial) {
            const base: ClassIn = { title: initial.title, weekday: initial.weekday, start: initial.start, end: initial.end, location: initial.location, who: initial.who, note: initial.note }
            const patch = trimmed<ClassIn>(changedFields(base, fields()), ['title', 'location', 'note'])
            if (Object.keys(patch).length > 0) await api.updateClass(initial.id, patch)
          } else {
            await api.createClass(clean(fields()))
          }
          await finish()
        })
      }}>
        {gone ? <GoneNotice what="class" busy={ed.busy} onSaveAsNew={() => void saveAsNew()} onDiscard={onClose} /> : null}
        {initial && !gone ? <p className="meta text-clay">This changes the whole weekly series.</p> : null}
        <div><label className="field-label" htmlFor="c-title">Title</label><input id="c-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="c-day">Weekday</label>
            <select id="c-day" className="field" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
              {WEEKDAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="c-who">Who</label>
            <select id="c-who" className="field" value={who} onChange={(e) => setWho(e.target.value as ClassIn['who'])}>
              <option value="both">Both</option><option value="samu">Samu</option><option value="sansu">Sansu</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="c-start">Start</label><input id="c-start" type="time" className="field" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div><label className="field-label" htmlFor="c-end">End</label><input id="c-end" type="time" className="field" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        </div>
        <div><label className="field-label" htmlFor="c-loc">Location</label><input id="c-loc" className="field" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} /></div>
        <div><label className="field-label" htmlFor="c-note">Note</label><textarea id="c-note" className="field min-h-[72px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></div>
        {ed.err ? <p role="alert" className="error-text">{ed.err}</p> : null}
        {!gone ? (
          <div className="sheet-actions">
            <button className="btn-primary" type="submit" disabled={ed.busy || !title.trim()}>{ed.busy ? 'Saving…' : 'Save'}</button>
            {initial ? <button type="button" className="btn-ghost !border-clay !text-clay" disabled={ed.busy} onClick={() => setConfirm(true)}>Delete</button> : null}
          </div>
        ) : null}
      </form>
      <ConfirmDialog open={confirm} title="Delete this class?" description="This removes the whole weekly series." confirmLabel="Delete class" onCancel={() => setConfirm(false)} onConfirm={() => {
        if (!initial) return
        setConfirm(false)
        void ed.attempt(async () => {
          try { await api.deleteClass(initial.id) } catch (e) { if (!isMissing(e)) throw e }
          await finish()
        })
      }} />
    </Sheet>
  )
}

export function DeadlineSheet({ open, onClose, initial, missing = false, selectedDate, onSaved }: { open: boolean; onClose: () => void; initial: Deadline | null; missing?: boolean; selectedDate: string; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [date, setDate] = useState(initial?.date ?? selectedDate)
  const [who, setWho] = useState<DeadlineIn['who']>(initial?.who ?? 'both')
  const [note, setNote] = useState(initial?.note ?? '')
  const [isEstimate, setIsEstimate] = useState(initial?.isEstimate ?? false)
  const [confirm, setConfirm] = useState(false)
  const ed = useEditor()
  const gone = Boolean(initial) && (missing || ed.gone)

  const fields = (): DeadlineIn => ({ title, date, who, note, isEstimate })
  const clean = (v: DeadlineIn): DeadlineIn => ({ ...v, title: v.title.trim(), note: v.note.trim() })
  const finish = async () => { await onSaved(); onClose() }
  const saveAsNew = () => ed.attempt(async () => { await api.createDeadline(clean(fields())); await finish() })

  return (
    <Sheet open={open} title={initial ? 'Edit deadline' : 'Add deadline'} onClose={onClose} busy={ed.busy}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault()
        if (gone) return
        await ed.attempt(async () => {
          if (initial) {
            const base: DeadlineIn = { title: initial.title, date: initial.date, who: initial.who, note: initial.note, isEstimate: initial.isEstimate }
            const patch = trimmed<DeadlineIn>(changedFields(base, fields()), ['title', 'note'])
            if (Object.keys(patch).length > 0) await api.updateDeadline(initial.id, patch)
          } else {
            await api.createDeadline(clean(fields()))
          }
          await finish()
        })
      }}>
        {gone ? <GoneNotice what="deadline" busy={ed.busy} onSaveAsNew={() => void saveAsNew()} onDiscard={onClose} /> : null}
        <div><label className="field-label" htmlFor="d-title">Title</label><input id="d-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="d-date">Date</label><input id="d-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div>
            <label className="field-label" htmlFor="d-who">Who</label>
            <select id="d-who" className="field" value={who} onChange={(e) => setWho(e.target.value as DeadlineIn['who'])}>
              <option value="both">Both</option><option value="samu">Samu</option><option value="sansu">Sansu</option>
            </select>
          </div>
        </div>
        <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={isEstimate} onChange={(e) => setIsEstimate(e.target.checked)} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" /><span>Estimated date</span></label>
        <div><label className="field-label" htmlFor="d-note">Note</label><textarea id="d-note" className="field min-h-[72px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} /></div>
        {ed.err ? <p role="alert" className="error-text">{ed.err}</p> : null}
        {!gone ? (
          <div className="sheet-actions">
            <button className="btn-primary" type="submit" disabled={ed.busy || !title.trim()}>{ed.busy ? 'Saving…' : 'Save'}</button>
            {initial ? <button type="button" className="btn-ghost !border-clay !text-clay" disabled={ed.busy} onClick={() => setConfirm(true)}>Delete</button> : null}
          </div>
        ) : null}
      </form>
      <ConfirmDialog open={confirm} title="Delete this deadline?" description="This removes the deadline." confirmLabel="Delete deadline" onCancel={() => setConfirm(false)} onConfirm={() => {
        if (!initial) return
        setConfirm(false)
        void ed.attempt(async () => {
          try { await api.deleteDeadline(initial.id) } catch (e) { if (!isMissing(e)) throw e }
          await finish()
        })
      }} />
    </Sheet>
  )
}

const goalFields = (g: Goal): GoalIn => ({ title: g.title, description: g.description, trackId: g.trackId, targetDate: g.targetDate, status: g.status })

export function GoalSheet({ open, onClose, initial, live, missing = false, tracks, readOnly = false, onSaved }: {
  open: boolean; onClose: () => void; initial: Goal | null; live: Goal | null; missing?: boolean
  tracks: { id: number; name: string }[]; readOnly?: boolean; onSaved: () => Promise<void>
}) {
  // The goal as this editor last saw it; only fields that differ from it are sent.
  const [base, setBase] = useState<GoalIn | null>(initial ? goalFields(initial) : null)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [trackId, setTrackId] = useState(initial?.trackId ? String(initial.trackId) : '')
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '')
  const [status, setStatus] = useState<GoalIn['status']>(initial?.status ?? 'active')
  const [confirm, setConfirm] = useState(false)
  const [stepToDelete, setStepToDelete] = useState<Step | null>(null)
  const [stepTitle, setStepTitle] = useState('')
  const ed = useEditor()
  const gone = Boolean(initial) && (missing || ed.gone)
  const steps = live?.milestones ?? initial?.milestones ?? []

  const fields = (): GoalIn => ({ title, description, trackId: trackId ? Number(trackId) : null, targetDate: targetDate || null, status })
  const clean = (g: GoalIn): GoalIn => ({ ...g, title: g.title.trim(), description: g.description.trim() })
  const saveAsNew = () => ed.attempt(async () => { await api.createGoal(clean(fields())); await onSaved(); onClose() })
  // A milestone (or its goal) removed elsewhere just refreshes; a deleted goal then shows the notice above.
  const stepAction = (fn: () => Promise<unknown>) => ed.attempt(async () => {
    try { await fn() } catch (e) { if (!isMissing(e)) throw e }
    await onSaved()
  }, () => 'Couldn’t save. Try again.')

  return (
    <Sheet open={open} title={initial ? 'Goal' : 'Add goal'} onClose={onClose} busy={ed.busy}>
      <div className="space-y-3">
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault()
          if (readOnly || gone) return
          await ed.attempt(async () => {
            if (initial && base) {
              const patch = trimmed<GoalIn>(changedFields(base, fields()), ['title', 'description'])
              if (Object.keys(patch).length > 0) setBase(goalFields(await api.updateGoal(initial.id, patch)))
              await onSaved()
            } else {
              await api.createGoal(clean(fields()))
              await onSaved()
              onClose()
            }
          })
        }}>
          {gone ? <GoneNotice what="goal" busy={ed.busy} canSave={!readOnly} onSaveAsNew={() => void saveAsNew()} onDiscard={onClose} /> : null}
          <div><label className="field-label" htmlFor="g-title">Title</label><input id="g-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} disabled={readOnly} /></div>
          <div><label className="field-label" htmlFor="g-desc">Description</label><textarea id="g-desc" className="field min-h-[72px]" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} disabled={readOnly} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="g-track">Track</label>
              <select id="g-track" className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)} disabled={readOnly}>
                <option value="">No track</option>
                {tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div><label className="field-label" htmlFor="g-date">Target date</label><input id="g-date" type="date" className="field" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} disabled={readOnly} /></div>
          </div>
          <div>
            <label className="field-label" htmlFor="g-status">Status</label>
            <select id="g-status" className="field" value={status} onChange={(e) => setStatus(e.target.value as GoalIn['status'])} disabled={readOnly}>
              <option value="active">Active</option><option value="done">Done</option>
            </select>
          </div>
          {ed.err ? <p role="alert" className="error-text">{ed.err}</p> : null}
          {!gone ? (
            <div className="sheet-actions">
              {!readOnly ? <button className="btn-primary" type="submit" disabled={ed.busy || !title.trim()}>{ed.busy ? 'Saving…' : 'Save'}</button> : <p className="meta">You can view this goal, but only the owner can change it.</p>}
              {initial && !readOnly ? <button type="button" className="btn-ghost !border-clay !text-clay" disabled={ed.busy} onClick={() => setConfirm(true)}>Delete</button> : null}
            </div>
          ) : null}
        </form>
        {initial && !gone ? (
          <div className="border-t border-rule pt-3 space-y-2">
            <p className="text-[1rem] font-semibold text-ink">Milestones</p>
            <p className="meta">{steps.filter((m) => m.done).length}/{steps.length} done</p>
            <ul className="space-y-2">
              {steps.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3">
                  <label className="flex min-h-[44px] items-center gap-2">
                    <input type="checkbox" checked={m.done} disabled={readOnly || ed.busy} onChange={(e) => { const done = e.target.checked; void stepAction(() => api.updateMilestone(m.id, { done })) }} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" />
                    <span className={m.done ? 'text-graphite line-through' : 'text-ink'}>{m.title}</span>
                  </label>
                  {!readOnly ? <button type="button" className="btn-link min-w-[44px] justify-end" disabled={ed.busy} onClick={() => setStepToDelete(m)}>Delete</button> : null}
                </li>
              ))}
            </ul>
            {!readOnly ? (
              <form className="flex gap-2" onSubmit={(e) => {
                e.preventDefault()
                const v = stepTitle.trim()
                if (!v) return
                void stepAction(async () => { await api.createMilestone(initial.id, v); setStepTitle('') })
              }}>
                <label className="sr-only" htmlFor="step-title">Milestone title</label>
                <input id="step-title" className="field" value={stepTitle} onChange={(e) => setStepTitle(e.target.value)} placeholder="Milestone" maxLength={200} />
                <button className="btn-ghost" type="submit" disabled={ed.busy}>Add</button>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
      <ConfirmDialog open={confirm} title="Delete this goal?" description="This also deletes its milestones." confirmLabel="Delete goal" onCancel={() => setConfirm(false)} onConfirm={() => {
        if (!initial) return
        setConfirm(false)
        void ed.attempt(async () => {
          try { await api.deleteGoal(initial.id) } catch (e) { if (!isMissing(e)) throw e }
          await onSaved()
          onClose()
        })
      }} />
      <ConfirmDialog open={stepToDelete !== null} title="Delete this milestone?" description={stepToDelete ? `This removes “${stepToDelete.title}” from the goal.` : ''} confirmLabel="Delete milestone" onCancel={() => setStepToDelete(null)} onConfirm={() => {
        const m = stepToDelete
        setStepToDelete(null)
        if (!m) return
        void ed.attempt(async () => {
          try { await api.deleteMilestone(m.id) } catch (e) { if (!isMissing(e)) throw e }
          await onSaved()
        }, () => 'Couldn’t delete milestone. Try again.')
      }} />
    </Sheet>
  )
}
