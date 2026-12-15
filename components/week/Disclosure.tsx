'use client'

import { useState } from 'react'

/** A collapsible Week section with a count, an optional hint and an add action. */
export function Disclosure({ title, count, hint, actionLabel, onAction, children }: {
  title: string
  count?: number
  hint?: string | null
  actionLabel: string
  onAction: () => void
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <details className="border-t border-rule pt-3" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-2">
        <span className="min-w-0">
          <span className="block text-[1.125rem] leading-6 font-semibold text-ink">
            {title}{typeof count === 'number' && count > 0 ? ` · ${count}` : ''}
          </span>
          {hint ? <span className="meta block">{hint}</span> : null}
        </span>
        <span className="meta shrink-0">{open ? 'Hide' : 'Show'}</span>
      </summary>
      <div className="mt-3 space-y-3">
        <button type="button" className="btn-ghost" onClick={onAction}>{actionLabel}</button>
        {children}
      </div>
    </details>
  )
}
