import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from 'expo-router'

const REFRESH_MS = 60_000
type Listener = () => void
const listeners = new Set<Listener>()

/** Tells every open screen that shared data changed (same idea as the web's DATA_CHANGED_EVENT). */
export function dataChanged() {
  listeners.forEach((l) => l())
}

/**
 * Server data that stays fresh: on screen focus, when the app returns, every minute while open,
 * and after any local change. The newest request wins; failures keep the last data.
 */
export function useLive<T>(load: (signal: AbortSignal) => Promise<T>, key: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [refreshing, setRefreshing] = useState(false)
  const current = useRef<AbortController | null>(null)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  }, [load])

  const refresh = useCallback(async () => {
    current.current?.abort()
    const ac = new AbortController()
    current.current = ac
    try {
      const next = await loadRef.current(ac.signal)
      if (current.current !== ac) return
      setData(next)
      setError(null)
    } catch (err) {
      if (current.current === ac && (err as Error)?.name !== 'AbortError') setError(err)
    }
  }, [])

  const pull = useCallback(async () => {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }, [refresh])

  useEffect(() => {
    setData(null)
    void refresh()
  }, [key, refresh])

  useFocusEffect(
    useCallback(() => {
      void refresh()
      const tick = setInterval(() => {
        if (AppState.currentState === 'active') void refresh()
      }, REFRESH_MS)
      const sub = AppState.addEventListener('change', (s) => s === 'active' && void refresh())
      listeners.add(refresh)
      return () => {
        clearInterval(tick)
        sub.remove()
        listeners.delete(refresh)
      }
    }, [refresh]),
  )

  useEffect(() => () => current.current?.abort(), [])
  return { data, error, refresh, pull, refreshing, setData }
}
