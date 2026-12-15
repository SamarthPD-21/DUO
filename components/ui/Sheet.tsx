'use client'

import { useEffect, useId, useRef } from 'react'
import { useCalmMotion } from '@/lib/client/motion'
import { registerDialogSession } from './dialogStack'

export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  const { reduced } = useCalmMotion()

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog || !open) return

    const release = registerDialogSession(() => onCloseRef.current())
    if (!dialog.open) dialog.showModal()

    const first = dialog.querySelector<HTMLElement>('input:not([type=hidden]), textarea, select, button')
    const focusTimer = window.setTimeout(() => first?.focus(), reduced ? 0 : 30)

    return () => {
      window.clearTimeout(focusTimer)
      if (dialog.open) dialog.close()
      release()
    }
  }, [open, reduced])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const onCancel = (e: Event) => {
      e.preventDefault()
      onCloseRef.current()
    }
    dialog.addEventListener('cancel', onCancel)
    return () => dialog.removeEventListener('cancel', onCancel)
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="m-0 h-dvh max-h-dvh w-full max-w-full bg-transparent p-0 backdrop:bg-[#232C28]/28 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-[680px]"
      onClick={(e) => { if (e.target === ref.current) onClose() }}
    >
      {open ? (
        <div className="flex min-h-full items-end sm:items-center">
          <div className={`flex w-full max-h-[90dvh] flex-col overflow-hidden rounded-t-[16px] border border-rule bg-paper pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:rounded-[16px] sm:pb-0 ${reduced ? '' : 'motion-safe:animate-[sheet-in_180ms_ease-out]'}`}>
            <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 sm:px-6">
              <h2 id={titleId} className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">{title}</h2>
              <button type="button" className="btn-ghost min-w-[44px] px-2" aria-label="Close" onClick={onClose}>Close</button>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 [--sheet-pad:1rem] sm:[--sheet-pad:1.5rem]">{children}</div>
          </div>
        </div>
      ) : null}
    </dialog>
  )
}
