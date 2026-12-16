'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { formatLongDate } from '@/lib/client/dates'
import type { WorkCount, WorkDay } from '@/lib/types'

const METRICS = [
  { id: 'tasks', label: 'Tasks done' },
  { id: 'focusMinutes', label: 'Focus minutes' },
  { id: 'solved', label: 'Solved' },
] as const
const PEOPLE = [
  { id: 'samu', name: 'Samu', shape: 'rounded-sm bg-pine' },
  { id: 'sansu', name: 'Sansu', shape: 'rounded-full bg-clay' },
] as const

type Metric = keyof WorkCount
const METRIC_KEY = 'duo.work-metric'

function axisStep(peak: number) {
  const minimum = Math.max(1, peak / 3)
  const magnitude = 10 ** Math.floor(Math.log10(minimum))
  const factor = [1, 2, 5, 10].find((value) => value * magnitude >= minimum) ?? 10
  return factor * magnitude
}

export function OurWeek({ work }: { work: WorkDay[] }) {
  const heading = useId()
  const detail = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [metric, setMetric] = useState<Metric>('tasks')
  const [changed, setChanged] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [tabDay, setTabDay] = useState(work.length - 1)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = METRICS.find((option) => option.id === localStorage.getItem(METRIC_KEY))
        if (saved) setMetric(saved.id)
      } catch { /* The graph still works when browser storage is disabled. */ }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  function choose(value: Metric) {
    if (value === metric) return
    setMetric(value)
    setSelected(null)
    setChanged(true)
    try { localStorage.setItem(METRIC_KEY, value) } catch { /* Keep the choice for this view. */ }
  }

  const values = work.map(({ members }) => PEOPLE.map(({ id }) => members[id][metric]))
  const step = axisStep(Math.max(0, ...values.flat()))
  const peak = step * 3
  const totals = PEOPLE.map((_, index) => values.reduce((total, day) => total + day[index], 0))
  const together = values.filter(([mine, theirs]) => mine > 0 && theirs > 0).length
  const active = selected === null ? undefined : work[selected]
  const metricLabel = METRICS.find((option) => option.id === metric)?.label
  const message = together > 0
    ? `You both made progress on ${together} ${together === 1 ? 'day' : 'days'} this week.`
    : totals.some(Boolean) ? 'Every little step adds up.' : 'A fresh week to build together.'

  function move(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'Escape') {
      setSelected(null)
      return
    }
    const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (offset === undefined) return
    event.preventDefault()
    buttons.current[Math.max(0, Math.min(index + offset, work.length - 1))]?.focus()
  }

  return (
    <section className="raised space-y-3 p-4" aria-labelledby={heading}>
      <div>
        <h2 id={heading} className="text-lg font-semibold text-ink">Our week</h2>
        <p className="meta">Little steps, together.</p>
      </div>
      <div role="group" aria-label="Work metric" className="grid grid-cols-3 rounded-xl bg-tint p-1">
        {METRICS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === metric}
            onClick={() => choose(id)}
            className={
              'min-h-[44px] rounded-lg px-1 text-sm font-medium '
              + (id === metric ? 'bg-sheet text-ink shadow-sm' : 'text-graphite')
            }
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        {PEOPLE.map(({ id, name, shape }, index) => (
          <p key={id} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`size-2.5 ${shape}`} />
            {name} <strong className="tabular-nums">{totals[index]}</strong>
          </p>
        ))}
      </div>
      <div
        key={metric}
        className={
          'relative grid grid-cols-[auto_minmax(0,1fr)] gap-2 '
          + (changed ? 'motion-safe:animate-[work-fade_160ms_ease-out]' : '')
        }
      >
        <div aria-hidden="true" className="flex h-28 flex-col justify-between text-right text-xs tabular-nums text-graphite">
          {[3, 2, 1, 0].map((scale) => <span key={scale}>{scale * step}</span>)}
        </div>
        <div className="relative grid grid-cols-7">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1 flex h-26 flex-col justify-between">
            {[0, 1, 2, 3].map((line) => <div key={line} className="border-t border-rule" />)}
          </div>
          {work.map(({ date }, index) => {
            const label = formatLongDate(date)
            return (
              <button
                key={date}
                ref={(node) => { buttons.current[index] = node }}
                type="button"
                tabIndex={index === tabDay ? 0 : -1}
                aria-label={`${label}, Samu ${values[index][0]}, Sansu ${values[index][1]}`}
                aria-describedby={index === selected ? detail : undefined}
                onFocus={() => { setSelected(index); setTabDay(index) }}
                onClick={() => setSelected(index)}
                onKeyDown={(event) => move(event, index)}
                className={`relative min-w-0 rounded px-0.5 ${index === selected ? 'bg-tint/60' : ''}`}
              >
                <span aria-hidden="true" className="flex h-28 items-end justify-center gap-0.5 pb-1 pt-1">
                  {PEOPLE.map(({ id, shape }, person) => (
                    <span
                      key={id}
                      className={`w-2.5 max-w-[40%] ${shape} ${values[index][person] === 0 ? 'opacity-35' : ''}`}
                      style={{ height: values[index][person] === 0 ? 2 : `max(3px, ${values[index][person] / peak * 100}%)` }}
                    />
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  className={`meta block py-1 text-xs ${index === work.length - 1 ? 'underline underline-offset-4' : ''}`}
                >
                  {label.split(' ')[0]}
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <p id={detail} className="meta min-h-5" aria-live="polite">
        {active && selected !== null
          ? `${formatLongDate(active.date)} · Samu ${values[selected][0]} · Sansu ${values[selected][1]}`
          : message}
      </p>
      <details className="meta">
        <summary className="cursor-pointer py-1">View data table</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{metricLabel} over the last seven days</caption>
          <thead><tr><th scope="col">Day</th><th scope="col">Samu</th><th scope="col">Sansu</th></tr></thead>
          <tbody>{work.map(({ date }, index) => (
            <tr key={date} className="border-t border-rule">
              <th scope="row" className="py-1 font-normal">{formatLongDate(date)}</th>
              <td>{values[index][0]}</td><td>{values[index][1]}</td>
            </tr>
          ))}</tbody>
        </table>
      </details>
    </section>
  )
}
