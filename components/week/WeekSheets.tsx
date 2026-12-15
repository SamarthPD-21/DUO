'use client'
import { useState } from 'react'
import type { Block, ClassIn, Deadline, DeadlineIn, Goal, GoalIn, Note, NoteIn, Slot } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

const em = (e: unknown) => e instanceof ApiError && e.code === 'conflict' ? 'This changed somewhere else. Reload and try again.' : 'Couldn’t save. Try again.'

function addMin(t: string, m: number) {
  const [hh, mm] = t.split(':').map(Number)
  const total = hh * 60 + mm + m
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total))
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
}

function defaultStart(date: string, today: string) {
  if (date !== today) return '09:00'
  const now = new Date()
  const nextHour = (now.getHours() + 1) % 24
  const candidate = `${String(nextHour).padStart(2, '0')}:00`
  if (nextHour === 0 || nextHour === 23) return '09:00'
  return candidate
}

export function BlockSheet({ open, onClose, date, tracks, block, readOnly = false, onSaved }: { open: boolean; onClose: () => void; date: string; meId: string; tracks: { id: number; name: string }[]; block: Block | null; readOnly?: boolean; onSaved: () => Promise<void> }) {
  const startDefault = block?.start ?? defaultStart(date, new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }))
  const [title, setTitle] = useState(block?.title ?? '')
  const [start, setStart] = useState(startDefault)
  const [end, setEnd] = useState(block?.end ?? addMin(startDefault, 30))
  const [kind, setKind] = useState<'focus' | 'dsa' | 'class' | 'other'>(block?.kind ?? 'focus')
  const [trackId, setTrackId] = useState(block?.trackId ? String(block.trackId) : '')
  const [d, setD] = useState(block?.date ?? date)
  const [done, setDone] = useState(block?.done ?? false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  return <Sheet open={open} title={block ? (readOnly ? 'Block' : 'Edit block') : 'Add block'} onClose={onClose}><form className="space-y-3" onSubmit={async e => { e.preventDefault(); if (readOnly) return; setBusy(true); setErr(null); try { const payload = { date: d, start, end, title: title.trim(), trackId: trackId ? Number(trackId) : null, kind }; if (block) await api.updateBlock(block.id, { ...payload, done }); else await api.createBlock(payload); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } finally { setBusy(false) } }}>
    <div><label className="field-label" htmlFor="b-title">Title</label><input id="b-title" className="field" value={title} onChange={e => setTitle(e.target.value)} required maxLength={80} disabled={readOnly} /></div>
    <div className="grid grid-cols-2 gap-3"><div><label className="field-label" htmlFor="b-start">Start</label><input id="b-start" type="time" className="field" value={start} onChange={e => setStart(e.target.value)} disabled={readOnly} /></div><div><label className="field-label" htmlFor="b-end">End</label><input id="b-end" type="time" className="field" value={end} onChange={e => setEnd(e.target.value)} disabled={readOnly} /></div></div>
    <div className="grid grid-cols-2 gap-3"><div><label className="field-label" htmlFor="b-date">Date</label><input id="b-date" type="date" className="field" value={d} onChange={e => setD(e.target.value)} disabled={readOnly} /></div><div><label className="field-label" htmlFor="b-kind">Kind</label><select id="b-kind" className="field" value={kind} onChange={e => setKind(e.target.value as typeof kind)} disabled={readOnly}><option value="focus">Focus</option><option value="dsa">Practice</option><option value="class">Class</option><option value="other">Other</option></select></div></div>
    <div><label className="field-label" htmlFor="b-track">Track</label><select id="b-track" className="field" value={trackId} onChange={e => setTrackId(e.target.value)} disabled={readOnly}><option value="">No track</option>{tracks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
    {block ? <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={done} onChange={e => setDone(e.target.checked)} disabled={readOnly} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" /><span>Done</span></label> : null}
    {err ? <p role="alert" className="error-text">{err}</p> : null}
    <div className="sheet-actions">{!readOnly ? <button className="btn-primary" type="submit" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save'}</button> : null}{block && !readOnly ? <button type="button" className="btn-ghost !border-clay !text-clay" onClick={() => setConfirm(true)}>Delete</button> : null}{readOnly ? <p className="meta">You can view this block, but only the owner can change it.</p> : null}</div>
  </form>
  <ConfirmDialog open={confirm} title="Delete this block?" description="This removes the block from the plan." confirmLabel="Delete block" onConfirm={async () => { if (!block) return; setConfirm(false); try { await api.deleteBlock(block.id); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } }} onCancel={() => setConfirm(false)} />
  </Sheet>
}

export function ClassSheet({ open, onClose, initial, onSaved }: { open: boolean; onClose: () => void; initial: Slot | null; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [weekday, setWeekday] = useState(initial?.weekday ?? 1)
  const [start, setStart] = useState(initial?.start ?? '09:00')
  const [end, setEnd] = useState(initial?.end ?? '10:00')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [who, setWho] = useState<'samu' | 'sansu' | 'both'>(initial?.who ?? 'both')
  const [note, setNote] = useState(initial?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  return <Sheet open={open} title={initial ? 'Edit class' : 'Add class'} onClose={onClose}><form className="space-y-3" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(null); try { const payload: ClassIn = { title: title.trim(), weekday, start, end, location: location.trim(), who, note: note.trim() }; if (initial) await api.updateClass(initial.id, payload); else await api.createClass(payload); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } finally { setBusy(false) } }}>
    {initial ? <p className="meta text-clay">This changes the whole weekly series.</p> : null}
    <div><label className="field-label" htmlFor="c-title">Title</label><input id="c-title" className="field" value={title} onChange={e => setTitle(e.target.value)} required maxLength={80} /></div>
    <div className="grid grid-cols-2 gap-3"><div><label className="field-label" htmlFor="c-day">Weekday</label><select id="c-day" className="field" value={weekday} onChange={e => setWeekday(Number(e.target.value))}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></div><div><label className="field-label" htmlFor="c-who">Who</label><select id="c-who" className="field" value={who} onChange={e => setWho(e.target.value as typeof who)}><option value="both">Both</option><option value="samu">Samu</option><option value="sansu">Sansu</option></select></div></div>
    <div className="grid grid-cols-2 gap-3"><div><label className="field-label" htmlFor="c-start">Start</label><input id="c-start" type="time" className="field" value={start} onChange={e => setStart(e.target.value)} /></div><div><label className="field-label" htmlFor="c-end">End</label><input id="c-end" type="time" className="field" value={end} onChange={e => setEnd(e.target.value)} /></div></div>
    <div><label className="field-label" htmlFor="c-loc">Location</label><input id="c-loc" className="field" value={location} onChange={e => setLocation(e.target.value)} maxLength={80} /></div>
    <div><label className="field-label" htmlFor="c-note">Note</label><textarea id="c-note" className="field min-h-[72px]" value={note} onChange={e => setNote(e.target.value)} maxLength={500} /></div>
    {err ? <p role="alert" className="error-text">{err}</p> : null}
    <div className="sheet-actions"><button className="btn-primary" type="submit" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save'}</button>{initial ? <button type="button" className="btn-ghost !border-clay !text-clay" onClick={() => setConfirm(true)}>Delete</button> : null}</div>
  </form>
  <ConfirmDialog open={confirm} title="Delete this class?" description="This removes the whole weekly series." confirmLabel="Delete class" onConfirm={async () => { if (!initial) return; setConfirm(false); try { await api.deleteClass(initial.id); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } }} onCancel={() => setConfirm(false)} />
  </Sheet>
}

export function DeadlineSheet({ open, onClose, initial, selectedDate, onSaved }: { open: boolean; onClose: () => void; initial: Deadline | null; selectedDate: string; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [date, setDate] = useState(initial?.date ?? selectedDate)
  const [who, setWho] = useState<'samu' | 'sansu' | 'both'>(initial?.who ?? 'both')
  const [note, setNote] = useState(initial?.note ?? '')
  const [isEstimate, setIsEstimate] = useState(initial?.isEstimate ?? false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  return <Sheet open={open} title={initial ? 'Edit deadline' : 'Add deadline'} onClose={onClose}><form className="space-y-3" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(null); try { const payload: DeadlineIn = { title: title.trim(), date, who, note: note.trim(), isEstimate }; if (initial) await api.updateDeadline(initial.id, payload); else await api.createDeadline(payload); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } finally { setBusy(false) } }}>
    <div><label className="field-label" htmlFor="d-title">Title</label><input id="d-title" className="field" value={title} onChange={e => setTitle(e.target.value)} required maxLength={200} /></div>
    <div className="grid grid-cols-2 gap-3"><div><label className="field-label" htmlFor="d-date">Date</label><input id="d-date" type="date" className="field" value={date} onChange={e => setDate(e.target.value)} /></div><div><label className="field-label" htmlFor="d-who">Who</label><select id="d-who" className="field" value={who} onChange={e => setWho(e.target.value as typeof who)}><option value="both">Both</option><option value="samu">Samu</option><option value="sansu">Sansu</option></select></div></div>
    <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={isEstimate} onChange={e => setIsEstimate(e.target.checked)} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" /><span>Estimated date</span></label>
    <div><label className="field-label" htmlFor="d-note">Note</label><textarea id="d-note" className="field min-h-[72px]" value={note} onChange={e => setNote(e.target.value)} maxLength={2000} /></div>
    {err ? <p role="alert" className="error-text">{err}</p> : null}
    <div className="sheet-actions"><button className="btn-primary" type="submit" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save'}</button>{initial ? <button type="button" className="btn-ghost !border-clay !text-clay" onClick={() => setConfirm(true)}>Delete</button> : null}</div>
  </form>
  <ConfirmDialog open={confirm} title="Delete this deadline?" description="This removes the deadline." confirmLabel="Delete deadline" onConfirm={async () => { if (!initial) return; setConfirm(false); try { await api.deleteDeadline(initial.id); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } }} onCancel={() => setConfirm(false)} />
  </Sheet>
}

export function GoalSheet({ open, onClose, initial, tracks, readOnly = false, onSaved }: { open: boolean; onClose: () => void; initial: Goal | null; tracks: { id: number; name: string }[]; readOnly?: boolean; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [trackId, setTrackId] = useState(initial?.trackId ? String(initial.trackId) : '')
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '')
  const [status, setStatus] = useState<'active' | 'done'>(initial?.status ?? 'active')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [stepTitle, setStepTitle] = useState('')
  return <Sheet open={open} title={initial ? 'Goal' : 'Add goal'} onClose={onClose}><div className="space-y-3">
    <form className="space-y-3" onSubmit={async e => { e.preventDefault(); if (readOnly) return; setBusy(true); setErr(null); try { const payload: GoalIn = { title: title.trim(), description: description.trim(), trackId: trackId ? Number(trackId) : null, targetDate: targetDate || null, status }; if (initial) await api.updateGoal(initial.id, payload); else await api.createGoal(payload); await onSaved(); if (!initial) onClose() } catch (e2) { setErr(em(e2)) } finally { setBusy(false) } }}>
      <div><label className="field-label" htmlFor="g-title">Title</label><input id="g-title" className="field" value={title} onChange={e => setTitle(e.target.value)} required maxLength={200} disabled={readOnly} /></div>
      <div><label className="field-label" htmlFor="g-desc">Description</label><textarea id="g-desc" className="field min-h-[72px]" value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} disabled={readOnly} /></div>
      <div className="grid grid-cols-2 gap-3"><div><label className="field-label" htmlFor="g-track">Track</label><select id="g-track" className="field" value={trackId} onChange={e => setTrackId(e.target.value)} disabled={readOnly}><option value="">No track</option>{tracks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div><div><label className="field-label" htmlFor="g-date">Target date</label><input id="g-date" type="date" className="field" value={targetDate} onChange={e => setTargetDate(e.target.value)} disabled={readOnly} /></div></div>
      <div><label className="field-label" htmlFor="g-status">Status</label><select id="g-status" className="field" value={status} onChange={e => setStatus(e.target.value as 'active' | 'done')} disabled={readOnly}><option value="active">Active</option><option value="done">Done</option></select></div>
      {err ? <p role="alert" className="error-text">{err}</p> : null}
      <div className="sheet-actions">{!readOnly ? <button className="btn-primary" type="submit" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save'}</button> : <p className="meta">You can view this goal, but only the owner can change it.</p>}{initial && !readOnly ? <button type="button" className="btn-ghost !border-clay !text-clay" onClick={() => setConfirm(true)}>Delete</button> : null}</div>
    </form>
    {initial ? (
      <div className="border-t border-rule pt-3 space-y-2">
        <p className="text-[1rem] font-semibold text-ink">Milestones</p>
        <p className="meta">{initial.milestones.filter(m => m.done).length}/{initial.milestones.length} done</p>
        <ul className="space-y-2">{initial.milestones.map(m => <li key={m.id} className="flex items-center justify-between gap-3"><label className="flex items-center gap-2"><input type="checkbox" checked={m.done} disabled={readOnly} onChange={async e => { try { await api.updateMilestone(m.id, { done: e.target.checked }); await onSaved() } catch { setErr('Couldn’t save. Try again.') } }} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" /><span className={m.done ? 'text-graphite line-through' : 'text-ink'}>{m.title}</span></label>{!readOnly ? <button type="button" className="btn-link" onClick={async () => { try { await api.deleteMilestone(m.id); await onSaved() } catch { setErr('Couldn’t save. Try again.') } }}>Delete</button> : null}</li>)}</ul>
        {!readOnly ? <form className="flex gap-2" onSubmit={async e => { e.preventDefault(); if (!stepTitle.trim()) return; try { await api.createMilestone(initial.id, stepTitle.trim()); setStepTitle(''); await onSaved() } catch { setErr('Couldn’t save. Try again.') } }}>
          <label className="sr-only" htmlFor="step-title">Milestone title</label>
          <input id="step-title" className="field" value={stepTitle} onChange={e => setStepTitle(e.target.value)} placeholder="Milestone" />
          <button className="btn-ghost" type="submit">Add</button>
        </form> : null}
      </div>
    ) : null}
  </div>
  <ConfirmDialog open={confirm} title="Delete this goal?" description="This also deletes its milestones." confirmLabel="Delete goal" onConfirm={async () => { if (!initial) return; setConfirm(false); try { await api.deleteGoal(initial.id); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } }} onCancel={() => setConfirm(false)} />
  </Sheet>
}

export function NoteSheet({ open, onClose, initial, onSaved }: { open: boolean; onClose: () => void; initial: Note | null; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [body, setBody] = useState(initial?.body ?? '')
  const [pinned, setPinned] = useState(initial?.pinned ?? false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [conflict, setConflict] = useState<Note | null>(null)
  const [current, setCurrent] = useState<Note | null>(initial)

  function loadCurrent(n: Note) {
    setTitle(n.title)
    setBody(n.body)
    setPinned(n.pinned)
    setConflict(null)
    setCurrent(n)
    setErr(null)
  }

  return <Sheet open={open} title={current ? 'Note' : 'Add note'} onClose={onClose}><form className="space-y-3" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setErr(null)
    try {
      const payload: NoteIn = { title: title.trim(), body, pinned }
      if (current) await api.updateNote(current.id, current.version, payload)
      else await api.createNote(payload)
      await onSaved(); onClose()
    } catch (e2) {
      if (e2 instanceof ApiError && e2.code === 'conflict') {
        setConflict(e2.note ?? null)
        setErr('This note changed somewhere else. Your draft is still here. Reload the current version or save your draft as a new note.')
      } else setErr(em(e2))
    } finally { setBusy(false) }
  }}>
    <div><label className="field-label" htmlFor="n-title">Title</label><input id="n-title" className="field" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} /></div>
    <div><label className="field-label" htmlFor="n-body">Body</label><textarea id="n-body" className="field min-h-[180px]" value={body} onChange={e => setBody(e.target.value)} maxLength={20000} /></div>
    <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={pinned} onChange={e => setPinned(e.target.checked)} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" /><span>Pin note</span></label>
    {err ? <p role="alert" className="error-text">{err}</p> : null}
    {conflict ? (
      <div className="space-y-2 border border-rule p-3">
        <p className="text-[0.9375rem] font-semibold text-ink">Current version</p>
        <p className="meta">Updated by {conflict.updatedBy}</p>
        <p className="whitespace-pre-wrap text-[0.875rem] text-ink">{conflict.body || '(empty)'}</p>
        <button type="button" className="btn-link" onClick={() => loadCurrent(conflict)}>Reload current version</button>
      </div>
    ) : null}
    <div className="sheet-actions">
      <button className="btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      {conflict ? <button type="button" className="btn-ghost" onClick={async () => { try { await api.createNote({ title: title.trim(), body, pinned: false }); await onSaved(); onClose() } catch { setErr('Couldn’t save new note.') } }}>Save as new note</button> : null}
      {current ? <button type="button" className="btn-ghost !border-clay !text-clay" onClick={() => setConfirm(true)}>Delete</button> : null}
    </div>
  </form>
  <ConfirmDialog open={confirm} title="Delete this note?" description="This removes the note for both people." confirmLabel="Delete note" onConfirm={async () => {
    if (!current) return
    setConfirm(false)
    try { await api.deleteNote(current.id, current.version); await onSaved(); onClose() }
    catch (e2) {
      if (e2 instanceof ApiError && e2.code === 'conflict') { setConflict(e2.note ?? null); setErr('This note changed somewhere else. Reload the current version before deleting, or keep your draft.') }
      else setErr(em(e2))
    }
  }} onCancel={() => setConfirm(false)} />
  </Sheet>
}
