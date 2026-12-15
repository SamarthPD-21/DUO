'use client'

import type { Solve } from '@/lib/types'
import { platformName } from '@/components/ui/SolvePicker'

function labelForSource(s: Solve['source']): string {
  if (s === 'accepted') return 'Accepted'
  if (s === 'estimated') return 'Estimated'
  return 'Logged'
}

export function SolvesBreakdown({ solves, compact = false }: { solves: Solve[]; compact?: boolean }) {
  const verified = solves.filter((s) => s.source === 'accepted')
  const inferredOrManual = solves.filter((s) => s.source !== 'accepted')
  const showGroupLabels = verified.length > 0 && inferredOrManual.length > 0

  return (
    <div className="space-y-3">
      {verified.length > 0 ? (
        <div className="space-y-1">
          {showGroupLabels ? <p className="meta font-semibold">Verified accepts</p> : null}
          <SolveItems solves={verified} compact={compact} />
        </div>
      ) : null}
      {inferredOrManual.length > 0 ? (
        <div className="space-y-1">
          {showGroupLabels ? <p className="meta font-semibold">Estimated &amp; logged</p> : null}
          <SolveItems solves={inferredOrManual} compact={compact} />
        </div>
      ) : null}
    </div>
  )
}

function SolveItems({ solves, compact }: { solves: Solve[]; compact: boolean }) {
  if (compact) {
    return (
      <ul className="space-y-1">
        {solves.map((s, i) => (
          <li key={`${s.platform}-${s.url ?? s.title}-${i}`} className="text-[0.875rem] text-graphite break-words">
            {s.title} <span className="meta">· {platformName(s.platform)} · {labelForSource(s.source)}</span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {solves.map((s, i) => (
        <li key={`${s.platform}-${s.url ?? s.title}-${i}`} className="py-3">
          <div className="min-w-0">
            {s.url ? (
              <a
                className="text-[1rem] text-pine underline underline-offset-2 break-words"
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {s.title}
              </a>
            ) : (
              <p className="text-[1rem] text-ink break-words">{s.title}</p>
            )}
            <p className="meta mt-0.5">
              {platformName(s.platform)} · {labelForSource(s.source)}{s.difficulty ? ` · ${s.difficulty}` : ''}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
