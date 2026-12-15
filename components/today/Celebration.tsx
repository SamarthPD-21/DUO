'use client'

import { motion } from 'motion/react'
import { calm } from '@/lib/client/motion'

const SHAPE = 'absolute bottom-0 h-[16px] w-[10px]'
const FINAL = {
  borderTopLeftRadius: 5,
  borderTopRightRadius: 5,
  borderBottomLeftRadius: 0,
  borderBottomRightRadius: 0,
}
const MEET_S = 0.72

/**
 * Two end bricks, one per person, slide 12px together and pivot ±45° on the
 * heart's bottom point. At rest, or under reduced motion, it is a still heart.
 */
export function MeetingHeart({ animate }: { animate: boolean }) {
  const box = 'relative mx-auto block h-[20px] w-[20px]'
  if (!animate) {
    return (
      <span aria-hidden="true" data-testid="wall-heart" data-state="resting" className={box}>
        <span
          className={`${SHAPE} left-0 bg-samu`}
          style={{ ...FINAL, transformOrigin: '100% 100%', rotate: '45deg' }}
        />
        <span
          className={`${SHAPE} left-[10px] bg-sansu`}
          style={{ ...FINAL, transformOrigin: '0% 100%', rotate: '-45deg' }}
        />
      </span>
    )
  }
  const transition = { duration: MEET_S, times: [0, 0.45, 1], ease: calm.ease }
  const corners = {
    borderTopLeftRadius: [2, 2, 5],
    borderTopRightRadius: [2, 2, 5],
    borderBottomLeftRadius: [2, 2, 0],
    borderBottomRightRadius: [2, 2, 0],
  }
  return (
    <span aria-hidden="true" data-testid="wall-heart" data-state="meeting" className={box}>
      <motion.span
        className={`${SHAPE} left-0 bg-samu`}
        style={{ transformOrigin: '100% 100%' }}
        initial={{ x: -12, rotate: 0 }}
        animate={{ x: [-12, 0, 0], rotate: [0, 0, 45], ...corners }}
        transition={transition}
      />
      <motion.span
        className={`${SHAPE} left-[10px] bg-sansu`}
        style={{ transformOrigin: '0% 100%' }}
        initial={{ x: 12, rotate: 0 }}
        animate={{ x: [12, 0, 0], rotate: [0, 0, -45], ...corners }}
        transition={transition}
      />
    </span>
  )
}

/**
 * The two signature lines from the wordmark, running under the wall and
 * curling up at their tips. Decorative only.
 */
export function SignatureStrokes() {
  return (
    <svg aria-hidden="true" focusable="false" width="48" height="16" viewBox="0 0 48 16" className="mx-auto block">
      <path
        d="M4 7 C4 10 6 10 9 10 H36 C40 10 42 9 43 5"
        stroke="var(--color-samu, #206149)"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M8 11 C8 14 10 14 13 14 H38 C42 14 44 13 45 9"
        stroke="var(--color-sansu, #963F30)"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}
