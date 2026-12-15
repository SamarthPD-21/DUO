'use client'

import { useRouter } from 'next/navigation'
import type { Agenda, U } from '@/lib/types'
import { addDays } from '@/lib/client/dates'
import { WEEKDAYS } from './weekAgenda'

export type WhoFilter = 'both' | U

/** Week paging, the seven-day strip and the person filter at the top of Week. */
export function WeekNav({ days, from, today, date, onDate, who, onWho, labelWho }: {
  days: Agenda[]
  from: string
  today: string
  date: string
  onDate: (date: string) => void
  who: WhoFilter
  onWho: (who: WhoFilter) => void
  labelWho: (w: WhoFilter) => string
}) {
  const router = useRouter()
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, -7)}`)}>
          Previous week
        </button>
        <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${today}`)}>
          Today
        </button>
        <button type="button" className="btn-ghost" onClick={() => router.push(`/week?date=${addDays(from, 7)}`)}>
          Next week
        </button>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[308px] grid-cols-7 gap-0">
          {days.map((d, i) => {
            const selected = d.date === date
            const tone = selected ? 'border-pine text-pine' : 'border-transparent text-graphite'
            return (
              <button
                key={d.date}
                type="button"
                aria-pressed={selected}
                aria-current={selected ? 'date' : undefined}
                onClick={() => {
                  onDate(d.date)
                  router.replace(`/week?date=${d.date}`)
                }}
                className={`min-h-[44px] min-w-[44px] border-b-2 px-1 py-2 text-center ${tone}`}
              >
                <span className="block text-[0.75rem] leading-4">{WEEKDAYS[i]}</span>
                <span className="block text-[1rem] font-semibold tabular-nums">{d.date.slice(8)}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div
        role="group"
        aria-label="Filter by person"
        className="inline-flex rounded-[6px] border border-rule bg-paper p-0.5"
      >
        {(['both', 'samu', 'sansu'] as const).map((w) => {
          const tone = who === w ? 'bg-[#f0eee7] font-semibold text-ink' : 'font-normal text-graphite hover:text-ink'
          return (
            <button
              key={w}
              type="button"
              aria-pressed={who === w}
              onClick={() => onWho(w)}
              className={`min-h-[44px] rounded-[4px] px-3 text-[0.875rem] ${tone}`}
            >
              {labelWho(w)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
