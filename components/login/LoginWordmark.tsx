'use client'

import { BeatHeart } from '@/components/ui/Hearts'
import { useCalmMotion } from '@/lib/client/motion'

export function LoginWordmark() {
  const { reduced } = useCalmMotion()
  return (
    <div className="mb-8">
      <p className="text-[1.75rem] leading-[2.125rem] font-semibold tracking-tight text-ink">
        DUO
        <BeatHeart reduced={reduced} />
      </p>
      <svg aria-hidden="true" width="72" height="10" viewBox="0 0 72 10" className="mt-2 block">
        <line x1="0" y1="2" x2="44" y2="2" stroke="#232C28" strokeWidth="2" strokeLinecap="round" />
        <line x1="0" y1="8" x2="62" y2="8" stroke="#963F30" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <p className="mt-6 text-[1.0625rem] leading-6 text-graphite">Your password opens your planner</p>
    </div>
  )
}
