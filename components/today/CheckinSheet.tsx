'use client'

import { useState } from 'react'
import type { Day } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { Sheet } from '@/components/ui/Sheet'

export function CheckinSheet({ day, open, onClose }: { day: Day; open: boolean; onClose: () => void }) {
  const [energy, setEnergy] = useState(3)
  const [mood, setMood] = useState(3)
  const [hours, setHours] = useState('0')
  const [wins, setWins] = useState('')
  const [blockers, setBlockers] = useState('')
  const [tomorrow, setTomorrow] = useState('')
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [seed, setSeed] = useState<string | null>(null)

  const seedKey = open ? `${day.date}:${day.checkin ? 'yes' : 'no'}:${day.checkin?.wins ?? ''}:${day.checkin?.hours ?? ''}` : null
  if (seed !== seedKey) {
    setSeed(seedKey)
    if (open) {
      const c = day.checkin
      setEnergy(c?.energy ?? 3)
      setMood(c?.mood ?? 3)
      setHours(String(c?.hours ?? 0))
      setWins(c?.wins ?? '')
      setBlockers(c?.blockers ?? '')
      setTomorrow(c?.tomorrow ?? '')
      setMore(Boolean(c?.wins || c?.blockers || c?.tomorrow))
      setErr(null)
    }
  }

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
    <Sheet open={open} title="Check-in" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        {!canEdit ? <p className="meta">Future days can be planned, not checked in.</p> : null}
        <div className="grid grid-cols-3 gap-3 max-[420px]:grid-cols-1">
          <div><label className="field-label" htmlFor="energy">Energy (1-5)</label><input id="energy" type="number" min={1} max={5} className="field" value={energy} onChange={(e) => setEnergy(Number(e.target.value))} /></div>
          <div><label className="field-label" htmlFor="mood">Mood (1-5)</label><input id="mood" type="number" min={1} max={5} className="field" value={mood} onChange={(e) => setMood(Number(e.target.value))} /></div>
          <div><label className="field-label" htmlFor="hours">Study hours</label><input id="hours" type="number" min={0} max={24} step={0.25} className="field" value={hours} onChange={(e) => setHours(e.target.value)} /></div>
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
    </Sheet>
  )
}
