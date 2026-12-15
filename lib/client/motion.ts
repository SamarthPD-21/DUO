'use client'

import { useSyncExternalStore } from 'react'

export const calm = {
  duration: { fast: 0.18, base: 0.28, slow: 0.45 },
  ease: [0.22, 1, 0.36, 1] as const,
  spring: { type: 'spring' as const, stiffness: 320, damping: 24, mass: 0.8 },
  pop: { type: 'spring' as const, stiffness: 420, damping: 18, mass: 0.6 },
  float: { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] as const },
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
function getSnapshot() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches }
function getServerSnapshot() { return false }

export function useCalmMotion() {
  const reduced = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  return {
    reduced,
    fade: reduced ? { duration: 0.01 } : { duration: calm.duration.base, ease: calm.ease },
    pop: reduced ? { duration: 0.01 } : calm.pop,
    spring: reduced ? { duration: 0.01 } : calm.spring,
  }
}

export function calmTransition(reduced: boolean, kind: 'pop' | 'spring' | 'fade' = 'spring') {
  if (reduced) return { duration: 0.01 }
  if (kind === 'pop') return calm.pop
  if (kind === 'fade') return { duration: calm.duration.base, ease: calm.ease }
  return calm.spring
}
