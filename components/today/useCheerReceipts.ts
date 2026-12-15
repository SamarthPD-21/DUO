'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Cheer } from '@/lib/types'
import { api } from '@/lib/client/api'

const POP_MS = 900

/**
 * Marks incoming unread messages seen only once they are actually displayed
 * while the sheet is open. Each message is tried once per opening; failures
 * wait for an explicit retry or the next opening. Closing stops all work.
 */
export function useCheerReceipts({
  open,
  meId,
  cheers,
  onSeen,
}: {
  open: boolean
  meId: string
  cheers: Cheer[]
  onSeen: (id: number) => void
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const session = useRef(0)
  const attempted = useRef<Set<number>>(new Set())
  const onSeenRef = useRef(onSeen)
  const popTimers = useRef<number[]>([])
  const [popped, setPopped] = useState<number[]>([])
  const [failed, setFailed] = useState<number[]>([])

  useEffect(() => {
    onSeenRef.current = onSeen
  }, [onSeen])

  useEffect(() => {
    if (!open) return
    session.current += 1
    attempted.current = new Set()
    const reset = window.setTimeout(() => {
      setFailed([])
      setPopped([])
    }, 0)
    const timers = popTimers.current
    return () => {
      window.clearTimeout(reset)
      for (const t of timers.splice(0)) window.clearTimeout(t)
      session.current += 1
    }
  }, [open])

  const mark = useCallback(async (id: number) => {
    const mine = session.current
    try {
      await api.markCheerSeen(id)
      if (session.current !== mine) return
      onSeenRef.current(id)
      setFailed((prev) => prev.filter((x) => x !== id))
    } catch {
      if (session.current !== mine) return
      setFailed((prev) => (prev.includes(id) ? prev : [...prev, id]))
    }
  }, [])

  useEffect(() => {
    const root = listRef.current
    if (!open || !root || typeof IntersectionObserver === 'undefined') return
    const mine = session.current
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || session.current !== mine) continue
        const id = Number((entry.target as HTMLElement).dataset.cheerId)
        if (!id || attempted.current.has(id)) continue
        attempted.current.add(id)
        observer.unobserve(entry.target)
        setPopped((prev) => [...prev, id])
        popTimers.current.push(window.setTimeout(() => setPopped((prev) => prev.filter((x) => x !== id)), POP_MS))
        void mark(id)
      }
    }, { threshold: 0.6 })
    for (const c of cheers) {
      if (c.fromUser === meId || c.seen || attempted.current.has(c.id)) continue
      const node = root.querySelector<HTMLElement>(`[data-cheer-id="${c.id}"]`)
      if (node) observer.observe(node)
    }
    return () => observer.disconnect()
  }, [open, cheers, meId, mark])

  const retry = useCallback(() => {
    for (const id of failed) void mark(id)
  }, [failed, mark])

  return { listRef, popped, failed, retry }
}
