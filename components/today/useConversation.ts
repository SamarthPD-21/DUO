'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Cheer } from '@/lib/types'
import { api, isAbort } from '@/lib/client/api'

const REFRESH_MS = 4_000

function merge(previous: Cheer[], incoming: Cheer[]): Cheer[] {
  const byId = new Map(previous.map((item) => [item.id, item]))
  let changed = false
  for (const item of incoming) {
    const existing = byId.get(item.id)
    if (!existing || (!existing.seen && item.seen)) {
      byId.set(item.id, item)
      changed = true
    }
  }
  return changed ? [...byId.values()].sort((a, b) => b.id - a.id) : previous
}

export function useConversation(open: boolean) {
  const [cheers, setCheers] = useState<Cheer[]>([])
  const [loaded, setLoaded] = useState(false)
  const [nextBefore, setNextBefore] = useState<number | null>()
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    let pending = false
    let first = true
    async function refresh() {
      if (pending || document.visibilityState === 'hidden') return
      pending = true
      try {
        const page = await api.cheers(undefined, controller.signal)
        if (controller.signal.aborted) return
        setCheers((previous) => merge(previous, page.items))
        if (first) {
          setNextBefore((previous) => previous === undefined ? page.next : previous)
          first = false
        }
        setLoaded(true)
        setLoadError(null)
      } catch (error) {
        if (!isAbort(error)) setLoadError('Couldn’t load messages. Reconnecting…')
      } finally {
        pending = false
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [open, retryCount])

  const markLocal = useCallback((id: number) => {
    setCheers((previous) => previous.map((item) => item.id === id ? { ...item, seen: true } : item))
  }, [])

  async function send(text: string) {
    const cheer = await api.sendCheer(text)
    setCheers((previous) => merge(previous, [cheer]))
    return cheer
  }

  async function loadMore() {
    if (nextBefore == null || loadingMore) return
    setLoadingMore(true)
    setLoadError(null)
    try {
      const page = await api.cheers(nextBefore)
      setCheers((previous) => merge(previous, page.items))
      setNextBefore(page.next)
    } catch (error) {
      if (!isAbort(error)) setLoadError('Couldn’t load older messages.')
    } finally {
      setLoadingMore(false)
    }
  }

  return {
    cheers, loaded, hasOlder: nextBefore != null, loadingMore, loadError, loadMore, markLocal, send,
    retryLoad: () => setRetryCount((count) => count + 1),
  }
}
