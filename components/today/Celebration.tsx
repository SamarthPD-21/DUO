'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { calm, calmTransition, useCalmMotion } from '@/lib/client/motion'

export function Celebration({ show, onClose }: { show: boolean; onClose: () => void }) {
  const { reduced } = useCalmMotion()

  useEffect(() => {
    if (!show) return
    const t = window.setTimeout(onClose, 3000)
    return () => window.clearTimeout(t)
  }, [show, onClose])

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : calm.duration.fast }}
        >
          <motion.div
            className="pointer-events-none w-full max-w-[320px] border border-rule bg-paper/96 px-4 py-4 text-center shadow-sm"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={calmTransition(reduced, 'spring')}
          >
            <div aria-hidden="true" className="relative mb-2 flex h-8 items-end justify-center">
              <motion.span
                className="inline-block h-4 w-4 rounded-[3px] bg-samu"
                initial={reduced ? false : { x: -18, y: 0 }}
                animate={reduced ? { x: -6, y: 0 } : { x: [-18, -6, -6], y: [0, -8, 0] }}
                transition={reduced ? { duration: 0.01 } : { duration: 0.7, times: [0, 0.45, 1], ease: calm.ease }}
              />
              <motion.span
                className="ml-2 inline-block h-4 w-4 rounded-[3px] bg-sansu"
                initial={reduced ? false : { x: 18, y: 0 }}
                animate={reduced ? { x: 6, y: 0 } : { x: [18, 6, 6], y: [0, -8, 0] }}
                transition={reduced ? { duration: 0.01 } : { duration: 0.7, times: [0, 0.45, 1], ease: calm.ease }}
              />
              <motion.span
                className="absolute text-[1.5rem] text-rose"
                style={{ top: -2 }}
                initial={reduced ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.2 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={reduced ? { duration: 0.01 } : { delay: 0.45, ...calm.pop }}
              >
                ♥
              </motion.span>
            </div>
            <p className="text-[1rem] leading-6 font-semibold text-ink">You both did it today.</p>
            <p className="meta mt-1">A small moment, earned together.</p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
