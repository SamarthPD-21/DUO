'use client'

import { useState } from 'react'
import type { Day } from '@/lib/types'
import { api } from '@/lib/client/api'
import { formatClock, remainingNow } from '@/lib/client/timer'
import { pauseTimer, resumeTimer, startTimer, unlinkTimerTask, useFocusTimer } from '@/lib/client/focusTimer'
import { notifyDataChanged } from '@/lib/client/live'
import { useNow } from '@/lib/client/useNow'
import { Sheet } from '@/components/ui/Sheet'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TimerDiscardDialog, TimerNotices, timerSaveAction, timerStatusLabel } from '@/components/shell/TimerParts'
import { ManualFocusForm } from './ManualFocusForm'

const FOLD_SUMMARY =
  'flex min-h-[44px] cursor-pointer list-none items-center text-[0.875rem] font-semibold text-graphite'

export function FocusSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  // A manual save or a delete in flight keeps the sheet open until its answer arrives.
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} title="Focus" onClose={onClose} busy={busy}>
      {open ? <FocusInner day={day} onClose={onClose} onBusy={setBusy} /> : <div />}
    </Sheet>
  )
}

function TimerPanel({ day }: { day: Day }) {
  const s = useFocusTimer(day.me.id)
  const now = useNow(1000)
  const [confirm, setConfirm] = useState(false)
  const timer = s.timer
  if (!timer) return null
  const rem = remainingNow(timer, now)
  const locked = Boolean(s.pending || s.savingId)
  const saving = Boolean(s.savingId)
  const save = timerSaveAction(s, 'Save minutes')
  const linkedId = timer.taskId
  const linked = linkedId === null ? null : day.members[day.me.id].tasks.find((t) => t.id === linkedId)

  return (
    <div className="space-y-3 border border-rule p-4">
      <p className="meta">Timer</p>
      <p
        role="timer"
        className="text-[2rem] leading-none font-semibold tabular-nums text-ink"
        aria-label={`${Math.floor(rem / 60)} minutes ${rem % 60} seconds remaining`}
      >
        {formatClock(rem)}
      </p>
      <p className="meta" aria-live="polite">{timerStatusLabel(s, rem)}</p>
      {linkedId !== null ? (
        <p className="meta flex flex-wrap items-center gap-x-2">
          <span>Task: {linked ? linked.title : 'linked task'}</span>
          {!saving ? (
            <button type="button" className="btn-link" onClick={() => unlinkTimerTask(linkedId)}>
              Unlink
            </button>
          ) : null}
        </p>
      ) : null}
      <div className="sheet-actions">
        {!locked && timer.running && rem > 0 ? (
          <button type="button" className="btn-ghost" onClick={pauseTimer}>Pause</button>
        ) : null}
        {!locked && !timer.running && rem > 0 ? (
          <button type="button" className="btn-ghost" onClick={resumeTimer}>Resume</button>
        ) : null}
        <button type="button" className="btn-primary" disabled={saving} onClick={() => void save.run()}>
          {save.label}
        </button>
        <button type="button" className="btn-ghost" disabled={saving} onClick={() => setConfirm(true)}>
          Discard
        </button>
      </div>
      {s.pending ? <p className="meta">{s.pending.minutes} min will be saved for {s.pending.date}.</p> : null}
      <TimerNotices s={s} />
      <TimerDiscardDialog open={confirm} onDone={() => setConfirm(false)} />
    </div>
  )
}

function StartForm({ day }: { day: Day }) {
  const tracks = day.tracks.filter((t) => t.userId === day.me.id)
  const openTasks = day.members[day.me.id].tasks.filter((t) => !t.done)
  const [minutes, setMinutes] = useState('25')
  const [trackId, setTrackId] = useState('')
  const [taskId, setTaskId] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const canFocus = day.date <= day.me.today

  function start() {
    const n = Number(minutes)
    if (!Number.isInteger(n) || n < 1 || n > 1440) {
      setErr('Enter minutes from 1 to 1440.')
      return
    }
    setErr(null)
    startTimer({
      owner: day.me.id,
      date: day.date,
      trackId: trackId ? Number(trackId) : null,
      taskId: taskId ? Number(taskId) : null,
      minutes: n,
    })
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="f-min">Minutes</label>
          <input
            id="f-min"
            type="number"
            min={1}
            max={1440}
            step={1}
            className="field"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="f-track">Track</label>
          <select id="f-track" className="field" value={trackId} onChange={(e) => setTrackId(e.target.value)}>
            <option value="">No track</option>
            {tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="f-task">Task (optional)</label>
        <select id="f-task" className="field" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
          <option value="">No task</option>
          {openTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </div>
      <div className="sheet-actions">
        <button type="button" className="btn-primary" onClick={start} disabled={!canFocus}>Start focus</button>
      </div>
      {err ? <p role="alert" className="error-text">{err}</p> : null}
    </div>
  )
}

function FocusInner({ day, onClose, onBusy }: {
  day: Day
  onClose: () => void
  onBusy: (busy: boolean) => void
}) {
  const s = useFocusTimer(day.me.id)
  const [err, setErr] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const canFocus = day.date <= day.me.today

  async function remove(id: number) {
    setConfirmId(null)
    onBusy(true)
    try {
      await api.deleteFocus(id)
      onBusy(false)
      notifyDataChanged()
      onClose()
    } catch {
      onBusy(false)
      setErr('Couldn’t delete focus. Try again.')
    }
  }

  return (
    <div className="space-y-4">
      {!canFocus ? <p className="meta">Focus can be logged on today or past days.</p> : null}
      {s.timer ? <TimerPanel day={day} /> : <StartForm day={day} />}

      <details className="border-t border-rule pt-3">
        <summary className={FOLD_SUMMARY}>Log manually</summary>
        <ManualFocusForm day={day} onSaved={onClose} onBusy={onBusy} />
      </details>

      <details className="border-t border-rule pt-3">
        <summary className={FOLD_SUMMARY}>Saved sessions</summary>
        <div className="mt-3 space-y-2">
          {day.focus.length === 0 ? <p className="meta">No focus sessions.</p> : null}
          {day.focus.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-3 border-b border-rule pb-2">
              <div>
                <p className="text-[0.9375rem] text-ink">{f.minutes} min{f.note ? ` · ${f.note}` : ''}</p>
                <p className="meta">{f.date}</p>
              </div>
              <button type="button" className="btn-link" onClick={() => setConfirmId(f.id)}>Delete</button>
            </div>
          ))}
        </div>
      </details>
      {err ? <p role="alert" className="error-text">{err}</p> : null}
      <ConfirmDialog
        open={confirmId !== null}
        title="Delete this focus session?"
        description="Its minutes will no longer count for this day."
        confirmLabel="Delete session"
        onConfirm={() => {
          if (confirmId !== null) void remove(confirmId)
        }}
        onCancel={() => setConfirmId(null)}
      />
    </div>
  )
}
