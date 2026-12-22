import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { FocusInput, Me } from '@duo/types'
import { api, ApiError, currentOwner } from './api'
import { dataChanged } from './live'
import { cancel, chime, scheduleTimerEnd } from './notify'
import { minutesLabel, uuid } from './format'

export type Running = {
  kind: 'focus' | 'break'
  startedAt: number
  minutes: number
  date: string
  taskId: number | null
  trackId: number | null
  label: string
  requestId: string
  notificationId: string | null
}
export type Finished = { kind: Running['kind']; minutes: number; label: string; at: number }

const key = (owner: string) => `duo.timer.${owner}`
const pendingKey = (owner: string) => `duo.focusPending.${owner}`

type Timer = {
  running: Running | null
  finished: Finished | null
  start: (opts: { minutes: number; kind?: Running['kind']; taskId?: number | null; trackId?: number | null; label?: string }) => Promise<void>
  stop: () => Promise<void>
  discard: () => Promise<void>
  dismiss: () => void
}

const Ctx = createContext<Timer | null>(null)

// One queue operation at a time, so a flush never overwrites a record appended meanwhile.
let queue: Promise<unknown> = Promise.resolve()
function serial<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job)
  queue = next.catch(() => {})
  return next
}

const readPending = async (owner: string): Promise<FocusInput[]> => JSON.parse((await AsyncStorage.getItem(pendingKey(owner))) ?? '[]')

/** Saves focus that could not reach the server earlier; the request id makes retries safe. */
function flushPending(owner: string) {
  return serial(async () => {
    const list = await readPending(owner)
    if (!list.length) return
    const left: FocusInput[] = []
    let saved = false
    for (const [i, item] of list.entries()) {
      // Signed out or switched account mid-flush: keep the rest for this owner's next session.
      if (currentOwner() !== owner) {
        left.push(...list.slice(i))
        break
      }
      try {
        await api.createFocus(item)
        saved = true
      } catch (err) {
        if (!(err instanceof ApiError)) left.push(item)
        // The linked task was deleted meanwhile: keep the minutes, drop the link.
        else if (err.status === 404 && item.taskId !== null) left.push({ ...item, taskId: null, trackId: null })
        // 409 "conflict" means this request id is already stored; 400 can never succeed.
        else if (!(err.status === 400 || (err.status === 409 && err.code === 'conflict'))) left.push(item)
      }
    }
    await AsyncStorage.setItem(pendingKey(owner), JSON.stringify(left))
    if (saved) dataChanged()
  })
}

function enqueue(owner: string, item: FocusInput) {
  return serial(async () => {
    await AsyncStorage.setItem(pendingKey(owner), JSON.stringify([...(await readPending(owner)), item]))
  })
}

export function TimerProvider({ me, children }: { me: Me; children: ReactNode }) {
  const [running, setRunning] = useState<Running | null>(null)
  const [finished, setFinished] = useState<Finished | null>(null)
  const ref = useRef<Running | null>(null)

  const persist = useCallback(
    async (next: Running | null) => {
      ref.current = next
      setRunning(next)
      if (next) await AsyncStorage.setItem(key(me.id), JSON.stringify(next))
      else await AsyncStorage.removeItem(key(me.id))
    },
    [me.id],
  )

  const complete = useCallback(
    async (r: Running, minutes: number, ring: boolean) => {
      // The 500 ms tick and an app-resume check can both see the end; only the first one finishes.
      if (ref.current?.requestId !== r.requestId) return
      ref.current = null
      // Queue the minutes before clearing the timer, so a kill in between loses nothing.
      const save = r.kind === 'focus' && minutes >= 1
      try {
        if (save) await enqueue(me.id, { date: r.date, taskId: r.taskId, trackId: r.trackId, minutes, note: '', requestId: r.requestId })
        await persist(null)
      } catch {
        ref.current = r // storage failed (phone full): keep the timer so the next check retries
        return
      }
      if (ring) chime()
      setFinished({ kind: r.kind, minutes, label: r.label, at: Date.now() })
      if (save) await flushPending(me.id)
    },
    [persist, me.id],
  )

  const check = useCallback(() => {
    const r = ref.current
    if (!r) return
    const end = r.startedAt + r.minutes * 60000
    // The scheduled notification already rang if the app was closed when time ran out.
    if (Date.now() >= end) void complete(r, r.minutes, Date.now() - end < 5000)
  }, [complete])

  useEffect(() => {
    void AsyncStorage.getItem(key(me.id))
      .then((raw) => {
        if (raw) {
          ref.current = JSON.parse(raw)
          setRunning(ref.current)
          check()
        }
      })
      .catch(() => {})
    void flushPending(me.id)
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        check()
        void flushPending(me.id)
      }
    })
    return () => sub.remove()
  }, [me.id, check])

  useEffect(() => {
    if (!running) return
    const t = setInterval(check, 500)
    return () => clearInterval(t)
  }, [running, check])

  const value = useMemo<Timer>(
    () => ({
      running,
      finished,
      start: async ({ minutes, kind = 'focus', taskId = null, trackId = null, label = '' }) => {
        const current = ref.current
        if (current) {
          // Switching tasks keeps the minutes already focused.
          await cancel(current.notificationId)
          await complete(current, Math.floor((Date.now() - current.startedAt) / 60000), false)
        }
        const startedAt = Date.now()
        const end = startedAt + minutes * 60000
        const notificationId =
          kind === 'focus'
            ? await scheduleTimerEnd(end, `${minutesLabel(minutes)} of focus done 🎉`, label ? `“${label}” — take a breath.` : 'Take a short break.')
            : await scheduleTimerEnd(end, 'Break’s over', 'Ready for the next one?')
        setFinished(null)
        await persist({ kind, startedAt, minutes, date: me.today, taskId, trackId, label, requestId: uuid(), notificationId })
      },
      stop: async () => {
        const r = ref.current
        if (!r) return
        await cancel(r.notificationId)
        await complete(r, Math.floor((Date.now() - r.startedAt) / 60000), false)
      },
      discard: async () => {
        await cancel(ref.current?.notificationId)
        await persist(null)
      },
      dismiss: () => setFinished(null),
    }),
    [running, finished, persist, complete, me.today],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTimer(): Timer {
  const t = useContext(Ctx)
  if (!t) throw new Error('useTimer outside TimerProvider')
  return t
}
