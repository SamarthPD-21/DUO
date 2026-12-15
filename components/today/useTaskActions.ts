'use client'

import { useCallback, useRef, useState } from 'react'
import type { Day, Task } from '@/lib/types'
import { api, isAbort } from '@/lib/client/api'
import { useHeartBurst } from '@/lib/client/motion'
import { em, type Notice } from './todayShared'

const PIN_LIMIT = 3

/** Task mutations for Today. Every action refreshes afterwards and reports through `notify`. */
export function useTaskActions({ day, refresh, notify, onMark }: {
  day: Day
  refresh: () => Promise<unknown>
  notify: (n: Notice | null) => void
  onMark: () => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [undo, setUndo] = useState<Task | null>(null)
  const [poppedId, setPoppedId] = useState<number | null>(null)
  const [heartAt, setHeartAt] = useState<{ left: number; top: number } | null>(null)
  const hearts = useHeartBurst('tick')
  const popTimer = useRef(0)

  const run = useCallback(async (key: string, fn: () => Promise<void>) => {
    setBusy(key)
    notify(null)
    try {
      await fn()
    } catch (e) {
      if (!isAbort(e)) notify({ kind: 'err', text: em(e) })
    } finally {
      setBusy(null)
    }
  }, [notify])

  function celebrateTick(task: Task, origin: HTMLElement | null) {
    if (origin) {
      const r = origin.getBoundingClientRect()
      setHeartAt({ left: r.left + r.width / 2, top: r.top + r.height / 2 })
    }
    hearts.fire()
    setPoppedId(task.id)
    window.clearTimeout(popTimer.current)
    popTimer.current = window.setTimeout(() => setPoppedId(null), 220)
  }

  function toggle(task: Task, origin: HTMLElement | null) {
    void run(`task-${task.id}`, async () => {
      const r = await api.updateTask(task.id, { done: !task.done })
      if (!task.done && r.task.done) {
        celebrateTick(task, origin)
        setUndo(task)
        notify({ kind: 'ok', text: 'Task done.' })
      } else if (task.done) {
        setUndo(null)
        notify({ kind: 'ok', text: 'Task reopened.' })
      }
      if (r.drawMark) onMark()
      await refresh()
    })
  }

  function undoLast() {
    const t = undo
    if (!t) return
    setUndo(null)
    void run(`task-${t.id}`, async () => {
      await api.updateTask(t.id, { done: false })
      await refresh()
      notify({ kind: 'ok', text: 'Task reopened.' })
    })
  }

  async function add(title: string): Promise<boolean> {
    let ok = false
    await run('add', async () => {
      await api.createTask({ date: day.date, title, trackId: null, estMinutes: 25, priority: 2, pinned: false })
      ok = true
      await refresh()
    })
    return ok
  }

  /**
   * Moves the chosen tasks to today as one step from the user's view: if any
   * move fails, the ones already moved go back to their original dates.
   */
  async function carry(ids: number[]) {
    const tasks = day.yesterdayOpen.filter((t) => ids.includes(t.id))
    const pinnedToday = day.members[day.me.id].tasks.filter((t) => t.pinned).length
    const pinnedMoving = tasks.filter((t) => t.pinned).length
    if (pinnedToday + pinnedMoving > PIN_LIMIT) {
      notify({ kind: 'err', text: 'Today already has pinned tasks. Unpin some first, or move fewer pinned tasks.' })
      return
    }
    setBusy('carry')
    notify(null)
    const moved: Task[] = []
    let failure: unknown = null
    for (const t of tasks) {
      try {
        await api.updateTask(t.id, { date: day.me.today })
        moved.push(t)
      } catch (e) {
        failure = e
        break
      }
    }
    const stuck: Task[] = []
    if (failure) {
      for (const t of moved.reverse()) {
        try {
          await api.updateTask(t.id, { date: t.date })
        } catch {
          stuck.push(t)
        }
      }
    }
    await refresh()
    setBusy(null)
    if (!failure) {
      const text = tasks.length === 1 ? 'Moved 1 task to today.' : `Moved ${tasks.length} tasks to today.`
      notify({ kind: 'ok', text })
    } else if (stuck.length === 0) {
      notify({ kind: 'err', text: `Couldn’t move these tasks, so none were moved. ${em(failure)}` })
    } else {
      const text = `Couldn’t move every task. ${stuck.length} already moved to today; check your list.`
      notify({ kind: 'err', text })
    }
  }

  return { busy, undo, poppedId, hearts: hearts.hearts, heartAt, toggle, undoLast, add, carry }
}
