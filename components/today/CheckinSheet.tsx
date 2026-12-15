'use client'

import { useState } from 'react'
import type { Day } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'

export function CheckinSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  const seedKey = open ? `${day.date}:${day.checkin ? `${day.checkin.energy}:${day.checkin.mood}:${day.checkin.hours}:${day.checkin.wins}:${day.checkin.blockers}:${day.checkin.tomorrow}` : 'none'}` : 'closed'
  return <Sheet open={open} title="Check-in" onClose={onClose}>{open ? <CheckinForm key={seedKey} day={day} onClose={onClose} /> : <div />}</Sheet>
}

function CheckinForm({ day, onClose }: { day: Day; onClose: () => void }) {
  const c = day.checkin
  const [energy, setEnergy] = useState(c?.energy ?? 3)
  const [mood, setMood] = useState(c?.mood ?? 3)
  const [hours, setHours] = useState(String(c?.hours ?? 0))
  const [wins, setWins] = useState(c?.wins ?? '')
  const [blockers, setBlockers] = useState(c?.blockers ?? '')
  const [tomorrow, setTomorrow] = useState(c?.tomorrow ?? '')
  const [more, setMore] = useState(Boolean(c?.wins || c?.blockers || c?.tomorrow))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const canEdit = day.date <= day.me.today
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!canEdit) return
    setBusy(true); setErr(null)
    try {
      await api.saveCheckin(day.date, { energy, mood, hours: Math.max(0, Math.min(24, Number(hours) || 0)), wins: wins.trim(), blockers: blockers.trim(), tomorrow: tomorrow.trim() })
      onClose()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? 'Couldn’t save check-in. Try again.' : 'Couldn’t save check-in. Try again.')
    } finally { setBusy(false) }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      {!canEdit ? <p className="meta">Future days can be planned, not checked in.</p> : null}
      <div className="grid grid-cols-3 gap-3 max-[420px]:grid-cols-1">
        <div><label className="field-label" htmlFor="energy">Energy (1-5)</label><input id="energy" type="number" min={1} max={5} className="field" value={energy} onChange={(e) => setEnergy(Number(e.target.value))} /></div>
        <div><label className="field-label" htmlFor="mood">Mood (1-5)</label><input id="mood" type="number" min={1} max={5} className="field" value={mood} onChange={(e) => setMood(Number(e.target.value))} /></div>
        <div><label className="field-label" htmlFor="hours">Study hours</label><input id="hours" type="number" min={0} max={24} step="any" className="field" value={hours} onChange={(e) => setHours(e.target.value)} /></div>
      </div>
      {more ? (
        <div className="space-y-3">
          <div><label className="field-label" htmlFor="wins">Wins</label><textarea id="wins" className="field min-h-[72px]" value={wins} onChange={(e) => setWins(e.target.value)} maxLength={2000} /></div>
          <div><label className="field-label" htmlFor="blockers">Blockers</label><textarea id="blockers" className="field min-h-[72px]" value={blockers} onChange={(e) => setBlockers(e.target.value)} maxLength={2000} /></div>
          <div><label className="field-label" htmlFor="tomorrow">Tomorrow</label><textarea id="tomorrow" className="field min-h-[72px]" value={tomorrow} onChange={(e) => setTomorrow(e.target.value)} maxLength={2000} /></div>
        </div>
      ) : <button type="button" className="btn-link" onClick={() => setMore(true)}>Add a reflection</button>}
      {err ? <p role="alert" className="error-text">{err}</p> : null}
      <div className="sheet-actions"><button type="submit" className="btn-primary" disabled={busy || !canEdit}>{busy ? 'Saving…' : 'Save check-in'}</button><button type="button" className="btn-ghost" onClick={onClose}>Close</button></div>
    </form>
  )
}
