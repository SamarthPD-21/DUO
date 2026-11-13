"use client";

import { cn } from "@/lib/client/theme";
import type { Task } from "@/lib/types";
import { ClockIcon, TrashIcon } from "@/components/icons";
import { IconButton } from "@/components/ui";
import { PRIORITY_STYLE } from "./taskGroups";

export function TaskRow({
  task,
  disabled,
  checkboxRef,
  onToggle,
  onDelete,
}: {
  task: Task;
  disabled: boolean;
  checkboxRef: (element: HTMLInputElement | null) => void;
  onToggle: (task: Task, nextDone: boolean) => void;
  onDelete: (task: Task) => void;
}) {
  const priorityStyle = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE[2];

  return (
    <li
      className={cn(
        "group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition",
        task.done
          ? "border-white/[0.05] bg-white/[0.015]"
          : "border-white/[0.07] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.045]",
      )}
    >
      <input
        ref={checkboxRef}
        id={`task-${task.id}`}
        type="checkbox"
        checked={task.done}
        disabled={disabled}
        onChange={(event) => onToggle(task, event.target.checked)}
        aria-label={`Mark "${task.title}" ${task.done ? "not done" : "done"}`}
        data-testid="task-toggle"
        className="size-5 shrink-0 cursor-pointer rounded-md border-white/20 bg-white/5 accent-emerald-400 disabled:cursor-wait"
      />
      <label
        htmlFor={`task-${task.id}`}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
      >
        <span
          className={cn(
            "truncate text-sm",
            task.done ? "text-faint line-through" : "font-medium text-white",
          )}
        >
          {task.title}
        </span>
      </label>
      <span
        className={cn(
          "badge hidden shrink-0 border sm:inline-flex",
          priorityStyle.className,
        )}
      >
        {priorityStyle.label}
      </span>
      <span className="hidden shrink-0 items-center gap-1 text-2xs tabular-nums text-soft sm:flex">
        <ClockIcon size={12} />
        {task.estMinutes}m
      </span>
      <IconButton
        label={`Delete "${task.title}"`}
        tone="danger"
        onClick={() => onDelete(task)}
        disabled={disabled}
        className="text-faint disabled:opacity-40"
      >
        <TrashIcon size={15} />
      </IconButton>
    </li>
  );
}
