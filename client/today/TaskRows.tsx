"use client";

import type { Task } from "@/shared/types";

type Track = { id: number; name: string };

/** Only what sets a task apart; an ordinary priority goes unsaid. */
function priorityLabel(t: Task) {
  if (t.pinned) return "First";
  return t.priority === 1 ? "High" : t.priority === 3 ? "Low" : null;
}

const DONE_TITLE = "text-graphite line-through";

function taskMeta(t: Task, trackName: string | null) {
  return [priorityLabel(t), `${t.estMinutes} min`, trackName].filter(Boolean).join(" · ");
}

export function TaskRows({
  tasks,
  tracks,
  busy,
  canComplete,
  onToggle,
  onOpen,
}: {
  tasks: Task[];
  tracks: Track[];
  busy: string | null;
  canComplete: boolean;
  onToggle: (t: Task) => void;
  onOpen: (t: Task) => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <ul>
      {tasks.map((task) => {
        const trackName = task.trackId ? (tracks.find((x) => x.id === task.trackId)?.name ?? "Track") : null;
        return (
          <li key={task.id} className="flex min-h-[48px] items-start gap-3 py-0.5">
            <label className="relative flex h-[44px] w-[44px] shrink-0 items-center justify-center">
              <span className="sr-only">
                {task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
              </span>
              <input
                type="checkbox"
                checked={task.done}
                disabled={!canComplete || busy === `task-${task.id}`}
                data-task-id={task.id}
                onChange={() => onToggle(task)}
                className="tick"
              />
            </label>
            <button
              type="button"
              className="min-h-[44px] min-w-0 flex-1 py-2 text-left"
              onClick={() => onOpen(task)}
            >
              <span className={`block text-[1.0625rem] leading-6 ${task.done ? DONE_TITLE : "text-ink"}`}>
                {task.title}
              </span>
              <span className="meta block">{task.done ? (trackName ?? "") : taskMeta(task, trackName)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
