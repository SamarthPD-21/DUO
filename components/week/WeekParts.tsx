'use client'

import type { Deadline, Goal } from '@/lib/types'

export function DeadlineRow({ d, labelWho, onEdit }: { d: Deadline; labelWho: (w: Deadline['who']) => string; onEdit: () => void }) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-rule pb-2">
      <div>
        <p className="text-[0.9375rem] text-ink">{d.title}{d.isEstimate ? ' (estimated)' : ''}</p>
        <p className="meta">{d.date} · {labelWho(d.who)}</p>
      </div>
      <button className="btn-link" onClick={onEdit}>Edit</button>
    </li>
  )
}

export function GoalList({ goals, meId, tracks, nameOf, onOpen }: { goals: Goal[]; meId: 'samu' | 'sansu'; tracks: { id: number; userId: string; name: string }[]; nameOf: (id: 'samu' | 'sansu') => string; onOpen: (g: Goal) => void }) {
  const mine = goals.filter((g) => g.userId === meId)
  const theirs = goals.filter((g) => g.userId !== meId)
  return (
    <div className="space-y-4">
      <GoalGroup title="Your goals" goals={mine} tracks={tracks} onOpen={onOpen} empty="No goals yet." />
      <GoalGroup title={`${nameOf(theirs[0]?.userId ?? (meId === 'samu' ? 'sansu' : 'samu'))}'s goals`} goals={theirs} tracks={tracks} onOpen={onOpen} empty="No goals yet." />
    </div>
  )
}

function GoalGroup({ title, goals, tracks, onOpen, empty }: { title: string; goals: Goal[]; tracks: { id: number; userId: string; name: string }[]; onOpen: (g: Goal) => void; empty: string }) {
  const byTrack = new Map<string, Goal[]>()
  for (const g of goals) {
    const track = g.trackId ? tracks.find((t) => t.id === g.trackId && t.userId === g.userId)?.name ?? 'Track' : 'No track'
    const list = byTrack.get(track) ?? []
    list.push(g)
    byTrack.set(track, list)
  }
  const groups = [...byTrack.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  return (
    <div className="space-y-2">
      <p className="meta font-semibold">{title}</p>
      {goals.length === 0 ? <p className="meta">{empty}</p> : groups.map(([track, items]) => (
        <div key={track} className="space-y-1">
          <p className="text-[0.8125rem] text-graphite">{track}</p>
          <ul className="space-y-2">
            {[...items].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.id - b.id).map((g) => {
              const done = g.milestones.filter((m) => m.done).length
              return (
                <li key={g.id} className="border-b border-rule pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[0.9375rem] text-ink">{g.title}</p>
                      <p className="meta">{g.status}{g.targetDate ? ` · ${g.targetDate}` : ''}{g.milestones.length ? ` · ${done}/${g.milestones.length} milestones` : ''}</p>
                    </div>
                    <button className="btn-link" onClick={() => onOpen(g)}>Open</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function Disclosure({ title, actionLabel, onAction, children }: { title: string; actionLabel: string; onAction: () => void; children: React.ReactNode }) {
  return (
    <details className="border-t border-rule pt-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-2">
        <span className="text-[1.125rem] leading-6 font-semibold text-ink">{title}</span>
        <span className="meta">Show</span>
      </summary>
      <div className="mt-3 space-y-3">
        <button type="button" className="btn-ghost" onClick={onAction}>{actionLabel}</button>
        {children}
      </div>
    </details>
  )
}
