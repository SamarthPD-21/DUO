'use client'

import { useState } from 'react'
import type { Contest, U } from '@/lib/types'
import { api, ApiError } from '@/lib/client/api'
import { platformName } from '@/components/ui/SolvePicker'
import { formatZoneDateTime } from './practiceFormat'

function formatDuration(durationS: number): string {
  const totalMin = Math.max(0, Math.round(durationS / 60))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h > 0 && m === 0) return `${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function ContestList({ contests, limit, me, partnerNickname, timeZone, onChange }: {
  contests: Contest[]
  limit: number
  me: U
  partnerNickname: string
  timeZone: string
  onChange: () => Promise<void>
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<{ id: string; text: string; targetGoing: boolean } | null>(null)
  const shown = contests.slice(0, limit)
  if (shown.length === 0) return <p className="meta">No upcoming contests.</p>

  async function togglePlan(c: Contest, targetGoing: boolean) {
    setBusy(c.id)
    setErr(null)
    try {
      await api.setContestPlan(c.id, targetGoing)
      await onChange()
    } catch (e) {
      const text = e instanceof ApiError && e.code === 'conflict'
        ? 'This contest has already started.'
        : 'Couldn’t update contest plan. Try again.'
      setErr({ id: c.id, text, targetGoing })
    } finally {
      setBusy(null)
    }
  }

  return (
    <ul className="space-y-3">
      {shown.map((c) => {
        const going = c.going.includes(me)
        const names = c.going.map((u) => (u === me ? 'You' : partnerNickname))
        const rowErr = err?.id === c.id ? err : null
        return (
          <li key={c.id} className="border-b border-rule pb-3">
            <a
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[1rem] text-pine underline underline-offset-2 break-words"
            >
              {c.name}
            </a>
            <p className="meta mt-1">
              {platformName(c.platform)} · {formatZoneDateTime(c.startsAt, timeZone)} · {formatDuration(c.durationS)}
            </p>
            <p className="meta mt-1">{names.length ? `Going: ${names.join(', ')}` : 'No one joined yet'}</p>
            <button
              type="button"
              className="btn-link"
              disabled={busy === c.id}
              onClick={() => void togglePlan(c, !going)}
            >
              {going ? 'Leave plan' : 'Join plan'}
            </button>
            {rowErr ? (
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p role="alert" className="error-text">{rowErr.text}</p>
                <button
                  type="button"
                  className="btn-link"
                  disabled={busy === c.id}
                  onClick={() => void togglePlan(c, rowErr.targetGoing)}
                >
                  Try again
                </button>
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
