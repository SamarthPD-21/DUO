'use client'

import { motion } from 'motion/react'
import type { Task } from '@/lib/types'
import { useCalmMotion } from '@/lib/client/motion'

type Track = { id: number; name: string }

function priorityLabel(t: Task) {
  if (t.pinned) return 'First'
  return t.priority === 1 ? 'High' : t.priority === 3 ? 'Low' : 'Normal'
}

const DONE_TITLE = 'text-graphite line-through'

function taskMeta(t: Task, trackName: string | null) {
  return `${priorityLabel(t)} · ${t.estMinutes} min${trackName ? ` · ${trackName}` : ''}`
}

export function TaskRows({ tasks, tracks, busy, poppedId, canComplete, onToggle, onOpen }: {
  tasks: Task[]
  tracks: Track[]
  busy: string | null
  poppedId: number | null
  canComplete: boolean
  onToggle: (t: Task, origin: HTMLElement | null) => void
  onOpen: (t: Task) => void
}) {
  const { reduced } = useCalmMotion()
  if (tasks.length === 0) return null
  return (
    <ul>
      {tasks.map((task) => {
        const trackName = task.trackId ? tracks.find((x) => x.id === task.trackId)?.name ?? 'Track' : null
        const popped = !reduced && poppedId === task.id
        return (
          <li key={task.id} className="flex min-h-[52px] items-start gap-3 border-b border-rule py-1">
            <label className="relative flex h-[44px] w-[44px] shrink-0 items-center justify-center">
              <span className="sr-only">
                {task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
              </span>
              <motion.span
                animate={{ scale: popped ? 1.15 : 1 }}
                transition={reduced ? { duration: 0.01 } : { duration: 0.12, ease: 'easeOut' }}
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  disabled={!canComplete || busy === `task-${task.id}`}
                  data-task-id={task.id}
                  onChange={(e) => onToggle(task, e.currentTarget)}
                  className="h-5 w-5 rounded-[4px] border border-graphite accent-[#206149]"
                />
              </motion.span>
            </label>
            <button type="button" className="min-h-[44px] min-w-0 flex-1 py-2 text-left" onClick={() => onOpen(task)}>
              <span className={`block text-[1.0625rem] leading-6 ${task.done ? DONE_TITLE : 'text-ink'}`}>
                {task.title}
              </span>
              <span className="meta block">
                {task.done ? (trackName ?? '') : taskMeta(task, trackName)}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
