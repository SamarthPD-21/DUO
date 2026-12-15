'use client'

import { useState } from 'react'
import { motion } from 'motion/react'
import type { Task } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useCalmMotion } from '@/lib/client/motion'

const em = (e: unknown) => {
  if (e instanceof ApiError && e.code === 'conflict') return 'This changed somewhere else. Reload and try again.'
  return 'Couldn’t save. Try again.'
}

export function TaskRows({ tasks, tracks, busy, poppedId, canComplete, onToggle, onOpen }: {
  tasks: Task[]
  tracks: { id: number; name: string }[]
  busy: string | null
  poppedId: number | null
  canComplete: boolean
  onToggle: (t: Task, origin: HTMLElement | null) => void
  onOpen: (t: Task) => void
}) {
  const { reduced } = useCalmMotion()
  return (
    <ul>
      {tasks.map((task) => (
        <li key={task.id} className="flex min-h-[52px] items-start gap-3 border-b border-rule py-2">
          <label className="relative mt-1 flex h-[44px] w-[44px] shrink-0 items-center justify-center">
            <span className="sr-only">{task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}</span>
            <motion.span
              animate={!reduced && poppedId === task.id && !task.done ? { scale: 1.15 } : { scale: 1 }}
              transition={reduced ? { duration: 0.01 } : { duration: 0.12, ease: 'easeOut' }}
            >
              <input
                type="checkbox"
                checked={task.done}
                disabled={!canComplete || busy === `task-${task.id}`}
                data-task-id={task.id}
                onChange={(e) => onToggle(task, e.currentTarget as HTMLElement)}
                className="h-5 w-5 rounded-[4px] border border-graphite accent-[#206149]"
              />
            </motion.span>
          </label>
          <button type="button" className="min-w-0 flex-1 py-2 text-left" onClick={() => onOpen(task)}>
            <span className={task.done ? 'block text-[1.0625rem] leading-6 text-graphite line-through' : 'block text-[1.0625rem] leading-6 text-ink'}>{task.title}</span>
            <span className="meta block">{task.pinned ? 'First' : task.priority === 1 ? 'High' : task.priority === 3 ? 'Low' : 'Normal'} · {task.estMinutes} min{task.trackId ? ` · ${tracks.find((x) => x.id === task.trackId)?.name ?? 'Track'}` : ''}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function TaskEditSheet({ task, tracks, canComplete, onClose, onSaved }: {
  task: Task | null
  tracks: { id: number; name: string }[]
  canComplete: boolean
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  if (!task) return null
  return <TaskEditSheetInner key={task.id} task={task} tracks={tracks} canComplete={canComplete} onClose={onClose} onSaved={onSaved} />
}

function TaskEditSheetInner({ task, tracks, canComplete, onClose, onSaved }: {
  task: Task
  tracks: { id: number; name: string }[]
  canComplete: boolean
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const [title, setTitle] = useState(task.title)
  const [trackId, setTrackId] = useState(task.trackId ? String(task.trackId) : '')
  const [est, setEst] = useState(String(task.estMinutes))
  const [priority, setPriority] = useState(String(task.priority))
  const [pinned, setPinned] = useState(task.pinned)
  const [date, setDate] = useState(task.date)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const trackName = tracks.find((t) => String(t.id) === trackId)?.name
  return (
    <Sheet open={!!task} title="Task details" onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr(null)
        try {
          await api.updateTask(task.id, { title: title.trim(), trackId: trackId ? Number(trackId) : null, estMinutes: Math.max(1, Number(est) || 25), priority: Number(priority) as 1 | 2 | 3, pinned, date })
          await onSaved(); onClose()
        } catch (e2) {
          if (e2 instanceof ApiError && e2.code === 'conflict' && pinned && !task.pinned) setErr('You can pin up to three tasks for this day. Unpin one first.')
          else setErr(em(e2))
        } finally { setBusy(false) }
      }}>
        <div><label className="field-label" htmlFor="et-title">Title</label><input id="et-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} /></div>
        <div>
          <label className="field-label" htmlFor="et-track">Track</label>
          <select id="et-track" className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)}><option value="">No track</option>{tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          {trackName ? <p className="meta mt-1">Track: {trackName}</p> : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="field-label" htmlFor="et-est">Estimate (minutes)</label><input id="et-est" type="number" min={1} max={1440} className="field" value={est} onChange={(e) => setEst(e.target.value)} /></div>
          <div><label className="field-label" htmlFor="et-pri">Priority</label><select id="et-pri" className="field" value={priority} onChange={(e) => setPriority(e.target.value)}><option value="1">High</option><option value="2">Normal</option><option value="3">Low</option></select></div>
        </div>
        <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" /><span className="text-[1rem] text-ink">Pin as first</span></label>
        <div><label className="field-label" htmlFor="et-date">Date</label><input id="et-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        {!canComplete ? <p className="meta">Future tasks can be planned now and completed on that day.</p> : null}
        {err ? <p role="alert" className="error-text">{err}</p> : null}
        <div className="sheet-actions"><button className="btn-primary" type="submit" disabled={busy || !title.trim()}>{busy ? 'Saving…' : 'Save changes'}</button><button className="btn-ghost" type="button" onClick={onClose}>Cancel</button><button className="btn-ghost ml-auto !border-clay !text-clay" type="button" onClick={() => setConfirm(true)}>Delete</button></div>
      </form>
      <ConfirmDialog open={confirm} title="Delete this task?" description="This removes the task from your list." confirmLabel="Delete task" onConfirm={async () => { setConfirm(false); try { await api.deleteTask(task.id); await onSaved(); onClose() } catch (e2) { setErr(em(e2)) } }} onCancel={() => setConfirm(false)} />
    </Sheet>
  )
}

export function CarrySheet({ open, tasks, ids, setIds, onClose, onMove }: { open: boolean; tasks: Task[]; ids: number[]; setIds: (v: number[]) => void; onClose: () => void; onMove: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} title="From yesterday" onClose={onClose}>
      <div className="space-y-3">
        <p className="meta">Select tasks to move to today.</p>
        {tasks.map((t) => (
          <label key={t.id} className="flex min-h-[44px] items-center gap-3">
            <input type="checkbox" checked={ids.includes(t.id)} onChange={(e) => setIds(e.target.checked ? [...ids, t.id] : ids.filter((x) => x !== t.id))} className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]" />
            <span className="text-[1rem] text-ink">{t.title}</span>
          </label>
        ))}
        <div className="sheet-actions"><button type="button" className="btn-primary" disabled={busy || ids.length === 0} onClick={async () => { setBusy(true); try { await onMove() } finally { setBusy(false) } }}>Move to today</button><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button></div>
      </div>
    </Sheet>
  )
}
