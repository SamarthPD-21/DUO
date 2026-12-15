'use client'

import { useState } from 'react'
import type { Step } from '@/lib/types'
import { api } from '@/lib/client/api'

/** The milestone list inside a goal editor: tick, add and ask to delete steps. */
export function GoalMilestones({ goalId, steps, readOnly, busy, run, onDelete }: {
  goalId: number
  steps: Step[]
  readOnly: boolean
  busy: boolean
  /** Runs a milestone change through the goal editor, then refreshes. */
  run: (fn: () => Promise<unknown>) => void
  onDelete: (step: Step) => void
}) {
  const [stepTitle, setStepTitle] = useState('')

  function add(e: React.FormEvent) {
    e.preventDefault()
    const v = stepTitle.trim()
    if (!v) return
    run(async () => {
      await api.createMilestone(goalId, v)
      setStepTitle('')
    })
  }

  return (
    <div className="border-t border-rule pt-3 space-y-2">
      <p className="text-[1rem] font-semibold text-ink">Milestones</p>
      <p className="meta">{steps.filter((m) => m.done).length}/{steps.length} done</p>
      <ul className="space-y-2">
        {steps.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3">
            <label className="flex min-h-[44px] items-center gap-2">
              <input
                type="checkbox"
                checked={m.done}
                disabled={readOnly || busy}
                onChange={(e) => {
                  const done = e.target.checked
                  run(() => api.updateMilestone(m.id, { done }))
                }}
                className="h-5 w-5 rounded-[4px] border-graphite accent-[#206149]"
              />
              <span className={m.done ? 'text-graphite line-through' : 'text-ink'}>{m.title}</span>
            </label>
            {!readOnly ? (
              <button
                type="button"
                className="btn-link min-w-[44px] justify-end"
                disabled={busy}
                onClick={() => onDelete(m)}
              >
                Delete
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {!readOnly ? (
        <form className="flex gap-2" onSubmit={add}>
          <label className="sr-only" htmlFor="step-title">Milestone title</label>
          <input
            id="step-title"
            className="field"
            value={stepTitle}
            onChange={(e) => setStepTitle(e.target.value)}
            placeholder="Milestone"
            maxLength={200}
          />
          <button className="btn-ghost" type="submit" disabled={busy}>Add</button>
        </form>
      ) : null}
    </div>
  )
}
