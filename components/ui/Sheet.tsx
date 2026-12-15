'use client'

import { useEffect, useId, useRef } from 'react'
import { useCalmMotion } from '@/lib/client/motion'

export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const returnFocus = useRef<HTMLElement | null>(null)
  const { reduced } = useCalmMotion()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.showModal()
      const first = dialog.querySelector<HTMLElement>('input:not([type=hidden]), textarea, select, button')
      window.setTimeout(() => first?.focus(), reduced ? 0 : 30)
    } else if (!open && dialog.open) {
      dialog.close()
      const target = returnFocus.current
      if (target?.isConnected) target.focus()
      else window.dispatchEvent(new Event('duo:restore-focus'))
    }
  }, [open, reduced])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const onCancel = (e: Event) => { e.preventDefault(); onClose() }
    dialog.addEventListener('cancel', onCancel)
    return () => dialog.removeEventListener('cancel', onCancel)
  }, [onClose])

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
