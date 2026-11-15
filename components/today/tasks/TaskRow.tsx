"use client";

import { motion, useReducedMotion } from "motion/react";
import { motionTokens, springs } from "@/lib/client/motion";
import { cn } from "@/lib/client/theme";
import type { Task } from "@/lib/types";
import { TrashIcon } from "@/components/icons";
import { TickBox } from "@/components/ui/TickBox";
import { PRIORITY_STYLE } from "./taskGroups";

export function TaskRow({
  task,
  color,
  disabled,
  checkboxRef,
  onToggle,
  onDelete,
}: {
  task: Task;
  color: string;
  disabled: boolean;
  checkboxRef: (element: HTMLInputElement | null) => void;
  onToggle: (task: Task, nextDone: boolean) => void;
  onDelete: (task: Task) => void;
}) {
  const reduce = useReducedMotion();
  const priority = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE[2];

  return (
    <motion.li
      layout={!reduce ? "position" : false}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -motionTokens.distance.xs }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: motionTokens.duration.fast } }}
      transition={springs.snappy}
      className="flex items-center gap-1"
    >
      <TickBox
        id={`task-${task.id}`}
        inputRef={checkboxRef}
        checked={task.done}
        busy={disabled}
        color={color}
        onChange={(next) => onToggle(task, next)}
        testId="task-toggle"
      />
      <div className="min-w-0 flex-1 py-3">
        {/* Only the title names the checkbox; the details below are read separately. */}
        <label
          htmlFor={`task-${task.id}`}
          className={cn(
            "block cursor-pointer text-[0.95rem] [overflow-wrap:anywhere] transition-colors duration-200",
            task.done ? "text-faint line-through decoration-faint/60" : "text-chalk",
          )}
        >
          {task.title}
        </label>
        {!task.done ? (
          <span className="mt-0.5 flex items-center gap-2 text-xs text-faint">
            <span className="tabular">{task.estMinutes} min</span>
            {task.priority === 1 ? <span className="text-[#ffb0a6]">Must do</span> : null}
          </span>
        ) : null}
      </div>
      <span className={cn("badge hidden shrink-0 border sm:inline-flex", priority.className)}>{priority.label}</span>
      <button
        type="button"
        className="btn-icon text-faint hover:text-danger"
        aria-label={`Delete "${task.title}"`}
        onClick={() => onDelete(task)}
        disabled={disabled}
      >
        <TrashIcon size={16} />
      </button>
    </motion.li>
  );
}
