'use client'

import type { Day } from '@/lib/types'
import { useCalmMotion } from '@/lib/client/motion'
import { MeetingHeart, SignatureStrokes } from './Celebration'
import { PracticeRow } from './PracticeRow'
import { WallRow } from './WallRow'
import type { Flourish } from './useFlourish'
import { bothWon, dayKind, isDayWon, wallRow } from './wallMath'

/** The shell's raised sheet: warm white, radius 16, Rule border, Ink lip and soft shadow. */
const SHEET = 'raised'

const MEET_TEXT = 'You both did it today.'

function Chevron() {
  return (
    <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" className="shrink-0">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Today's single raised sheet: two staggered rows of bricks, the practice
 * count, and the partner actions with the heart's reserved place between them.
 */
export function TodayWall({ day, flourish, onPartner, onFirst, onRefresh }: {
  day: Day
  flourish: Flourish | null
  onPartner: (focusMessage: boolean) => void
  onFirst: () => void
  onRefresh: () => Promise<void>
}) {
  const { reduced } = useCalmMotion()
  const me = day.me.id
  const partner = day.me.partner
  const kind = dayKind(day)
  const mine = wallRow(day.members[me].tasks)
  const theirs = wallRow(day.members[partner.id].tasks)
  const scored = kind === 'today'
  const both = scored && bothWon(day)
  const meeting = flourish?.kind === 'meet'
  const empty = mine.total === 0 && theirs.total === 0
  const drop = scored && flourish?.kind === 'brick' ? flourish.index : null
  const rowProps = { kind, reduced, quiet: meeting }

  return (
    <section
      aria-label="Our day"
      data-testid="today-wall"
      data-moment={flourish?.kind ?? 'none'}
      className={`${SHEET} px-4 pt-3 pb-1`}
    >
      <div className="relative">
        {empty ? (
          <p className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="meta">Both lists are open.</span>
            <button type="button" className="btn-link" onClick={onFirst}>What’s first?</button>
          </p>
        ) : (
          <div className="space-y-1">
            <WallRow
              who={me}
              name="You"
              row={mine}
              inset={false}
              won={scored && isDayWon(day.members[me].tasks)}
              stamp={flourish?.kind === 'won'}
              drop={drop}
              {...rowProps}
            />
            <WallRow
              who={partner.id}
              name={partner.nickname}
              row={theirs}
              inset
              won={scored && isDayWon(day.members[partner.id].tasks)}
              stamp={false}
              drop={null}
              {...rowProps}
            />
          </div>
        )}
        <p
          role="status"
          aria-live="polite"
          className={
            'pointer-events-none absolute inset-y-0 right-0 flex items-center text-right text-[0.875rem] leading-5 '
            + `font-semibold text-ink ${meeting ? 'bg-[var(--color-sheet,#FFFDF8)] pl-3' : ''}`
          }
        >
          {meeting ? MEET_TEXT : ''}
        </p>
      </div>

      <PracticeRow day={day} onSaved={onRefresh} />

      <div className="grid grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2">
        <button
          type="button"
          className="flex min-h-[44px] min-w-0 items-center gap-1 text-left text-[1rem] font-semibold text-ink"
          onClick={() => onPartner(false)}
        >
          <span className="truncate">{partner.nickname}’s day</span>
          <Chevron />
        </button>
        <span aria-hidden="true" className="pointer-events-none flex h-[44px] items-center justify-center">
          {both ? <MeetingHeart animate={meeting && !reduced} /> : <SignatureStrokes />}
        </span>
        <span className="flex justify-end">
          <button
            type="button"
            className={
              'inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-3 text-[1rem] font-semibold text-ink '
              + 'bg-[var(--color-mint,#E4F1E8)] hover:brightness-[0.97]'
            }
            onClick={() => onPartner(true)}
          >
            {day.unread > 0 ? (
              <span
                className="inline-block h-2 w-2 rounded-full bg-pine"
                role="img"
                aria-label={`${day.unread} unread messages`}
              />
            ) : null}
            Say hi
          </button>
        </span>
      </div>
    </section>
  )
}
