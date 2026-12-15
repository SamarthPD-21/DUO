'use client'

import { useEffect, useState } from 'react'
import type { Day } from '@/lib/types'
import { api } from '@/lib/client/api'
import { loadPendingSave, loadTimer, pause, remainingNow, resume, savePendingSave, saveTimer, type TimerState } from '@/lib/client/timer'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

function newId() { return crypto.randomUUID() }

export function FocusSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  return <Sheet open={open} title="Focus" onClose={onClose}>{open ? <FocusInner day={day} onClose={onClose} /> : <div />}</Sheet>
}

function FocusInner({ day, onClose }: { day: Day; onClose: () => void }) {
  const mine = day.members[day.me.id]
  const openTasks = mine.tasks.filter((t) => !t.done)
  const tracks = day.tracks.filter((t) => t.userId === day.me.id)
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

  useEffect(() => {
    const sync = () => { setNow(Date.now()); setTimer(loadTimer()) }
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('duo:timer-change', sync)
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', sync); window.removeEventListener('duo:timer-change', sync) }
  }, [])

  function persist(next: TimerState | null) { setTimer(next); saveTimer(next) }
  const rem = timer && timer.owner === day.me.id ? remainingNow(timer, now) : 0
  const mineTimer = timer && timer.owner === day.me.id ? timer : null

  async function saveElapsed(state: TimerState) {
    const snapshot = state
    const existing = loadPendingSave()
    const payload = existing && existing.requestId === snapshot.requestId
      ? existing
      : { requestId: snapshot.requestId, date: snapshot.date, trackId: snapshot.trackId, taskId: snapshot.taskId, minutes: Math.floor((snapshot.durationSec - remainingNow(snapshot, Date.now())) / 60), note: '' }
    if (payload.minutes <= 0) { setErr('Focus must be at least 1 minute before saving.'); return }
    if (payload.minutes > 1440) { setErr('Focus can be saved for up to 24 hours.'); return }
    savePendingSave(payload)
    setBusy(true); setErr(null)
    try {
      await api.createFocus(payload)
      savePendingSave(null)
      const current = loadTimer()
      if (current?.requestId === snapshot.requestId) {
        persist(null)
        window.dispatchEvent(new Event('duo:timer-saved'))
      }
      onClose()
    } catch { setErr('Couldn’t save focus. Try again.') } finally { setBusy(false) }
  }

  function start() {
    const n = Number(minutes)
    if (!Number.isInteger(n) || n < 1 || n > 1440) { setErr('Enter minutes from 1 to 1440.'); return }
    setErr(null)
    const dur = n * 60
    persist({ requestId: newId(), owner: day.me.id, date: day.date, trackId: trackId ? Number(trackId) : null, taskId: taskId ? Number(taskId) : null, durationSec: dur, remainingSec: dur, running: true, startedAt: Date.now() })
  }

  const canFocus = day.date <= day.me.today
  return (
    <>
      <div className="space-y-4">
        {!canFocus ? <p className="meta">Focus can be logged on today or past days.</p> : null}
        {mineTimer ? (
          <div className="space-y-3 border border-rule p-4">
            <p className="meta">Timer</p>
            <p className="text-[2rem] leading-none font-semibold tabular-nums text-ink" aria-label={`${Math.floor(rem / 60)} minutes ${rem % 60} seconds remaining`}>{String(Math.floor(rem / 60)).padStart(2, '0')}:{String(rem % 60).padStart(2, '0')}</p>
            <p className="meta" aria-live="polite">{mineTimer.running && rem > 0 ? 'Running' : rem === 0 ? 'Ready to save' : 'Paused'}</p>
            <div className="flex flex-wrap gap-2">
              {mineTimer.running && rem > 0 ? <button type="button" className="btn-ghost" disabled={busy} onClick={() => persist(pause(mineTimer, Date.now()))}>Pause</button> : rem > 0 ? <button type="button" className="btn-ghost" disabled={busy} onClick={() => persist(resume(mineTimer, Date.now()))}>Resume</button> : null}
              <button type="button" className="btn-primary" disabled={busy} onClick={() => void saveElapsed(mineTimer)}>Save minutes</button>
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => setConfirm(true)}>Discard</button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="field-label" htmlFor="f-min">Minutes</label><input id="f-min" type="number" min={1} max={1440} step={1} className="field" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></div>
              <div><label className="field-label" htmlFor="f-track">Track</label><select id="f-track" className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)}><option value="">No track</option>{tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
            </div>
            <div><label className="field-label" htmlFor="f-task">Task (optional)</label><select id="f-task" className="field" value={taskId} onChange={(e) => setTaskId(e.target.value)}><option value="">No task</option>{openTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></div>
            <button type="button" className="btn-primary" onClick={start} disabled={!canFocus}>Start focus</button>
          </div>
        )}

        <details className="border-t border-rule pt-3">
          <summary className="cursor-pointer list-none text-[0.875rem] font-semibold text-graphite">Log manually</summary>
          <form className="mt-3 space-y-3" onSubmit={async (e) => {
            e.preventDefault(); setBusy(true); setErr(null)
            const n = Number(manualMin)
            if (!Number.isInteger(n) || n < 1 || n > 1440) { setErr('Enter minutes from 1 to 1440.'); setBusy(false); return }
            try {
              await api.createFocus({ date: day.date, trackId: trackId ? Number(trackId) : null, taskId: taskId ? Number(taskId) : null, minutes: n, note: manualNote.trim(), requestId: newId() })
              setManualNote('')
              window.dispatchEvent(new Event('duo:timer-saved'))
              onClose()
            } catch { setErr('Couldn’t save focus. Try again.') } finally { setBusy(false) }
          }}>
            <div><label className="field-label" htmlFor="manual-min">Minutes</label><input id="manual-min" type="number" min={1} max={1440} step={1} className="field" value={manualMin} onChange={(e) => setManualMin(e.target.value)} /></div>
            <div><label className="field-label" htmlFor="manual-note">Note (optional)</label><input id="manual-note" className="field" value={manualNote} onChange={(e) => setManualNote(e.target.value)} maxLength={1000} /></div>
            <button className="btn-ghost" type="submit" disabled={busy || !canFocus}>Save manual focus</button>
          </form>
        </details>

        <details className="border-t border-rule pt-3">
          <summary className="cursor-pointer list-none text-[0.875rem] font-semibold text-graphite">Saved sessions</summary>
          <div className="mt-3 space-y-2">
            {day.focus.length === 0 ? <p className="meta">No focus sessions.</p> : day.focus.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 border-b border-rule pb-2">
                <div><p className="text-[0.9375rem] text-ink">{f.minutes} min{f.note ? ` · ${f.note}` : ''}</p><p className="meta">{f.date}</p></div>
                <button type="button" className="btn-link" onClick={async () => { try { await api.deleteFocus(f.id); window.dispatchEvent(new Event('duo:timer-saved')); onClose() } catch { setErr('Couldn’t delete focus. Try again.') } }}>Delete</button>
              </div>
            ))}
          </div>
        </details>
        {err ? <p role="alert" className="error-text">{err}</p> : null}
      </div>
      <ConfirmDialog open={confirm} title="Discard this timer?" description="The elapsed time will not be saved." confirmLabel="Discard timer" onConfirm={() => { if (busy) return; persist(null); setConfirm(false) }} onCancel={() => setConfirm(false)} />
    </>
  )
}
