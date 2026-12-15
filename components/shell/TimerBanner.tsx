'use client'

import { useEffect, useState } from 'react'
import type { Me } from '@/lib/types'
import { api } from '@/lib/client/api'
import { loadTimer, pause, remainingNow, resume, saveTimer, type TimerState } from '@/lib/client/timer'

function fmt(total: number) {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function TimerBanner({ me }: { me: Me }) {
  const [timer, setTimer] = useState<TimerState | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const sync = () => { setTimer(loadTimer()); setNow(Date.now()) }
    sync()
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    const onVis = () => sync()
    const onStorage = (e: StorageEvent) => { if (e.key === 'duo.timer.v1') sync() }
    window.addEventListener('duo:timer-change', sync)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('duo:timer-change', sync)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  if (!timer || timer.owner !== me.id) return null
  const rem = remainingNow(timer, now)
  const done = rem <= 0

  function persist(next: TimerState | null) {
    setTimer(next)
    saveTimer(next)
  }

  async function save() {
    if (!timer) return
    const elapsed = Math.floor((timer.durationSec - remainingNow(timer, Date.now())) / 60)
    if (elapsed <= 0) { setError('Focus must be at least 1 minute before saving.'); return }
    setBusy(true); setError(null)
    try {
      await api.createFocus({ date: timer.date, trackId: timer.trackId, taskId: timer.taskId, minutes: elapsed, note: '', requestId: timer.requestId })
      persist(null)
      window.dispatchEvent(new Event('duo:timer-saved'))
    } catch {
      setError('Couldn’t save focus. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mb-4 border border-rule px-3 py-2" role="status" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.9375rem] text-ink">
          <span className="font-semibold">Focus</span>{' '}
          <span className="tabular-nums">{fmt(rem)}</span>{' '}
          <span className="meta">{timer.running && !done ? 'Running' : done ? 'Ready to save' : 'Paused'}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {timer.running && !done ? <button type="button" className="btn-link" onClick={() => persist(pause(timer, Date.now()))}>Pause</button> : null}
          {!timer.running && !done ? <button type="button" className="btn-link" onClick={() => persist(resume(timer, Date.now()))}>Resume</button> : null}
          <button type="button" className="btn-link" disabled={busy} onClick={() => void save()}>Save</button>
          <button type="button" className="btn-link" onClick={() => { persist(null); setError(null) }}>Discard</button>
        </div>
      </div>
      {error ? <p role="alert" className="error-text mt-1">{error}</p> : null}
    </div>
  )
}
