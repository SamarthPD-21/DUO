'use client'

import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { calm, useCalmMotion } from '@/lib/client/motion'

const SHOW_MS = 3000

/**
 * Two upright blocks, one per person, slide together and lean into each other
 * to form a heart. Both pivot on the heart's bottom point. The overlay never
 * takes pointer input; any tap or Escape dismisses it while the tap still
 * reaches whatever is underneath.
 */
function MeetingHeart({ reduced }: { reduced: boolean }) {
  const shape = 'absolute bottom-0 h-[22px] w-[14px]'
  const final = {
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  }
  if (reduced) {
    return (
      <span aria-hidden="true" className="relative mx-auto mb-2 block h-[26px] w-[28px]">
        <span
          className={`${shape} left-0 bg-samu`}
          style={{ ...final, transformOrigin: '100% 100%', transform: 'rotate(45deg)' }}
        />
        <span
          className={`${shape} left-[14px] bg-sansu`}
          style={{ ...final, transformOrigin: '0% 100%', transform: 'rotate(-45deg)' }}
        />
      </span>
    )
  }
  const transition = { duration: 0.9, times: [0, 0.45, 1], ease: calm.ease }
  const corners = (top: number) => ({
    borderTopLeftRadius: [3, 3, top],
    borderTopRightRadius: [3, 3, top],
    borderBottomLeftRadius: [3, 3, 0],
    borderBottomRightRadius: [3, 3, 0],
  })
  return (
    <span aria-hidden="true" className="relative mx-auto mb-2 block h-[26px] w-[28px]">
      <motion.span
        className={`${shape} left-0 bg-samu`}
        style={{ transformOrigin: '100% 100%' }}
        initial={{ x: -18, rotate: 0 }}
        animate={{ x: [-18, 0, 0], rotate: [0, 0, 45], ...corners(7) }}
        transition={transition}
      />
      <motion.span
        className={`${shape} left-[14px] bg-sansu`}
        style={{ transformOrigin: '0% 100%' }}
        initial={{ x: 18, rotate: 0 }}
        animate={{ x: [18, 0, 0], rotate: [0, 0, -45], ...corners(7) }}
        transition={transition}
      />
    </span>
  )
}

export function Celebration({ show, onClose }: { show: boolean; onClose: () => void }) {
  const { reduced } = useCalmMotion()
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!show) return
    const close = () => onCloseRef.current()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    const t = window.setTimeout(close, SHOW_MS)
    window.addEventListener('pointerdown', close, { capture: true, passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('pointerdown', close, { capture: true })
      window.removeEventListener('keydown', onKey)
    }
  }, [show])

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
            className="w-full max-w-[280px] border border-rule bg-paper/96 px-4 py-3 text-center shadow-sm"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={reduced ? { duration: 0.01 } : { duration: calm.duration.base, ease: calm.ease }}
          >
            <MeetingHeart reduced={reduced} />
            <span className="block text-[1rem] leading-6 font-semibold text-ink">You both did it today.</span>
            <span className="meta mt-1 block">A small moment, earned together.</span>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
