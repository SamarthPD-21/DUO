'use client'
import { useState, useEffect } from 'react'
import type { Day, Task } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { loadTimer, pause, remainingNow, resume, saveTimer, type TimerState } from '@/lib/client/timer'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

const em = (e: unknown) => (e instanceof ApiError && e.code === 'conflict') ? 'This changed somewhere else. Reload and try again.' : 'Couldn’t save. Try again.'

export function TaskRows({ tasks, busy, onToggle, onOpen }: { tasks: Task[]; busy: string | null; onToggle: (t: Task) => void; onOpen: (t: Task) => void }) {
  return (
    <ul>
      {tasks.map(task => (
        <li key={task.id} className="flex min-h-[52px] items-start gap-3 border-b border-rule py-2">
          <label className="mt-1 flex h-[44px] w-[44px] shrink-0 items-center justify-center">
            <span className="sr-only">{task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}</span>
            <input type="checkbox" checked={task.done} disabled={busy===`task-${task.id}`} onChange={() => onToggle(task)} className="h-5 w-5 rounded-[4px] border border-graphite accent-[#206149]" />
          </label>
          <button type="button" className="min-w-0 flex-1 py-2 text-left" onClick={() => onOpen(task)}>
            <span className={task.done ? 'block text-[1.0625rem] leading-6 text-graphite line-through' : 'block text-[1.0625rem] leading-6 text-ink'}>{task.title}</span>
            <span className="meta block">{task.pinned ? 'First' : task.priority === 1 ? 'High' : task.priority === 3 ? 'Low' : 'Normal'} · {task.estMinutes} min</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function TaskEditSheet({ task, tracks, onClose, onSaved }: { task: Task | null; tracks: { id: number; name: string }[]; onClose: () => void; onSaved: () => Promise<void> }) {
  if (!task) return null
  return <TaskEditSheetInner key={task.id} task={task} tracks={tracks} onClose={onClose} onSaved={onSaved} />
}
function TaskEditSheetInner({ task, tracks, onClose, onSaved }: { task: Task; tracks: { id: number; name: string }[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(task.title); const [trackId, setTrackId] = useState(task.trackId ? String(task.trackId) : ''); const [est, setEst] = useState(String(task.estMinutes)); const [priority, setPriority] = useState(String(task.priority)); const [pinned, setPinned] = useState(task.pinned); const [date, setDate] = useState(task.date); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [confirm, setConfirm] = useState(false)
  return (
    <Sheet open={!!task} title="Task details" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api.updateTask(task.id, { title: title.trim(), trackId: trackId ? Number(trackId) : null, estMinutes: Math.max(1, Number(est)||25), priority: Number(priority) as 1|2|3, pinned, date }); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } finally { setBusy(false) } }}>
        <div><label className="field-label" htmlFor="et-title">Title</label><input id="et-title" className="field" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={200} /></div>
        <div><label className="field-label" htmlFor="et-track">Track</label><select id="et-track" className="field" value={trackId} onChange={e=>setTrackId(e.target.value)}><option value="">No track</option>{tracks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="et-est">Estimate (minutes)</label><input id="et-est" type="number" min={1} max={1440} className="field" value={est} onChange={e=>setEst(e.target.value)} /></div>
          <div><label className="field-label" htmlFor="et-pri">Priority</label><select id="et-pri" className="field" value={priority} onChange={e=>setPriority(e.target.value)}><option value="1">High</option><option value="2">Normal</option><option value="3">Low</option></select></div>
        </div>
        <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={pinned} onChange={e=>setPinned(e.target.checked)} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" /><span className="text-[1rem] text-ink">Pin as first</span></label>
        <div><label className="field-label" htmlFor="et-date">Date</label><input id="et-date" type="date" className="field" value={date} onChange={e=>setDate(e.target.value)} /></div>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <div className="flex flex-wrap gap-2"><button className="btn-primary" type="submit" disabled={busy || !title.trim()}>{busy?'Saving…':'Save changes'}</button><button className="btn-ghost" type="button" onClick={onClose}>Cancel</button><button className="btn-ghost ml-auto !border-clay !text-clay" type="button" onClick={()=>setConfirm(true)}>Delete</button></div>
      </form>
      <ConfirmDialog open={confirm} title="Delete this task?" description="This removes the task from your list." confirmLabel="Delete task" onConfirm={async()=>{ setConfirm(false); try { await api.deleteTask(task.id); await onSaved(); onClose() } catch(e2){ setErr(em(e2)) } }} onCancel={()=>setConfirm(false)} />
    </Sheet>
  )
}

export function CarrySheet({ open, tasks, ids, setIds, onClose, onMove }: { open: boolean; tasks: Task[]; ids: number[]; setIds: (v:number[])=>void; onClose: ()=>void; onMove: ()=>Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} title="From yesterday" onClose={onClose}>
      <div className="space-y-3">
        <p className="meta">Select tasks to move to today.</p>
        {tasks.map(t => (
          <label key={t.id} className="flex min-h-[44px] items-center gap-3">
            <input type="checkbox" checked={ids.includes(t.id)} onChange={e=>setIds(e.target.checked ? [...ids,t.id] : ids.filter(x=>x!==t.id))} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" />
            <span className="text-[1rem] text-ink">{t.title}</span>
          </label>
        ))}
        <div className="flex gap-2"><button type="button" className="btn-primary" disabled={busy || ids.length===0} onClick={async()=>{ setBusy(true); try{ await onMove() } finally{ setBusy(false) } }}>Move to today</button><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button></div>
      </div>
    </Sheet>
  )
}

function newId() { return crypto.randomUUID() }

export function FocusSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  return <Sheet open={open} title="Focus" onClose={onClose}>{open ? <FocusInner day={day} onClose={onClose} /> : <div />}</Sheet>
}
function FocusInner({ day, onClose }: { day: Day; onClose: () => void }) {
  const mine = day.members[day.me.id]
  const openTasks = mine.tasks.filter(t => !t.done)
  const tracks = day.tracks.filter(t => t.userId === day.me.id)
  const [timer, setTimer] = useState<TimerState | null>(() => loadTimer())
  const [now, setNow] = useState(() => Date.now())
  const [minutes, setMinutes] = useState('25')
  const [trackId, setTrackId] = useState('')
  const [taskId, setTaskId] = useState('')
  const [manualMin, setManualMin] = useState('25')
  const [manualNote, setManualNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); const v = () => { setNow(Date.now()); setTimer(loadTimer()) }; document.addEventListener('visibilitychange', v); return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', v) } }, [])
  function persist(next: TimerState | null) { setTimer(next); saveTimer(next) }
  const rem = timer ? remainingNow(timer, now) : 0
  async function saveElapsed(state: TimerState) {
    const elapsed = Math.floor((state.durationSec - remainingNow(state, now)) / 60)
    if (elapsed <= 0) { setErr('Focus must be at least 1 minute before saving.'); return }
    setBusy(true); setErr(null)
    try { await api.createFocus({ date: state.date, trackId: state.trackId, taskId: state.taskId, minutes: elapsed, note: '', requestId: state.requestId }); persist(null); onClose() }
    catch { setErr('Couldn’t save focus. Try again.') } finally { setBusy(false) }
  }
  return (
    <>
      <div className="space-y-4">
        {timer ? (
          <div className="space-y-3 border border-rule p-4">
            <p className="meta">Timer</p>
            <p className="text-[2rem] leading-none font-semibold tabular-nums text-ink">{String(Math.floor(rem/60)).padStart(2,'0')}:{String(rem%60).padStart(2,'0')}</p>
            <p className="meta">{timer.running ? 'Running' : rem === 0 ? 'Finished' : 'Paused'}</p>
            <div className="flex flex-wrap gap-2">
              {timer.running ? <button type="button" className="btn-ghost" onClick={()=>persist(pause(timer, now))}>Pause</button> : rem > 0 ? <button type="button" className="btn-ghost" onClick={()=>persist(resume(timer, now))}>Resume</button> : null}
              <button type="button" className="btn-primary" disabled={busy} onClick={() => void saveElapsed(timer)}>Save minutes</button>
              <button type="button" className="btn-ghost" onClick={() => setConfirm(true)}>Discard</button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="field-label" htmlFor="f-min">Minutes</label><input id="f-min" type="number" min={1} max={1440} className="field" value={minutes} onChange={e=>setMinutes(e.target.value)} /></div>
              <div><label className="field-label" htmlFor="f-track">Track</label><select id="f-track" className="field" value={trackId} onChange={e=>setTrackId(e.target.value)}><option value="">No track</option>{tracks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
            </div>
            <div><label className="field-label" htmlFor="f-task">Task (optional)</label><select id="f-task" className="field" value={taskId} onChange={e=>setTaskId(e.target.value)}><option value="">No task</option>{openTasks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></div>
            <button type="button" className="btn-primary" onClick={() => { const dur = Math.max(1, Number(minutes)||25)*60; persist({ requestId: newId(), owner: day.me.id, date: day.date, trackId: trackId?Number(trackId):null, taskId: taskId?Number(taskId):null, durationSec: dur, remainingSec: dur, running: true, startedAt: Date.now() }) }}>Start focus</button>
          </div>
        )}

        <details className="border-t border-rule pt-3">
          <summary className="cursor-pointer list-none text-[0.875rem] font-semibold text-graphite">Log manually</summary>
          <form className="mt-3 space-y-3" onSubmit={async (e)=>{ e.preventDefault(); setBusy(true); setErr(null); try { await api.createFocus({ date: day.date, trackId: trackId?Number(trackId):null, taskId: taskId?Number(taskId):null, minutes: Math.max(1, Math.min(1440, Number(manualMin)||25)), note: manualNote.trim(), requestId: newId() }); setManualNote(''); onClose() } catch { setErr('Couldn’t save focus. Try again.') } finally { setBusy(false) } }}>
            <div><label className="field-label" htmlFor="manual-min">Minutes</label><input id="manual-min" type="number" min={1} max={1440} className="field" value={manualMin} onChange={e=>setManualMin(e.target.value)} /></div>
            <div><label className="field-label" htmlFor="manual-note">Note (optional)</label><input id="manual-note" className="field" value={manualNote} onChange={e=>setManualNote(e.target.value)} maxLength={1000} /></div>
            <button className="btn-ghost" type="submit" disabled={busy}>Save manual focus</button>
          </form>
        </details>

        <details className="border-t border-rule pt-3">
          <summary className="cursor-pointer list-none text-[0.875rem] font-semibold text-graphite">Saved sessions</summary>
          <div className="mt-3 space-y-2">
            {day.focus.length === 0 ? <p className="meta">No focus sessions.</p> : day.focus.map(f => (
              <div key={f.id} className="flex items-center justify-between gap-3 border-b border-rule pb-2">
                <div><p className="text-[0.9375rem] text-ink">{f.minutes} min{f.note ? ` · ${f.note}` : ''}</p><p className="meta">{f.date}</p></div>
                <button type="button" className="btn-link" onClick={async()=>{ try { await api.deleteFocus(f.id); onClose() } catch { setErr('Couldn’t delete focus. Try again.') } }}>Delete</button>
              </div>
            ))}
          </div>
        </details>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
      </div>
      <ConfirmDialog open={confirm} title="Discard this timer?" description="The elapsed time will not be saved." confirmLabel="Discard timer" onConfirm={()=>{ persist(null); setConfirm(false) }} onCancel={()=>setConfirm(false)} />
    </>
  )
}
