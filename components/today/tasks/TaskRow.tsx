"use client";

import { motion, useReducedMotion } from "motion/react";
import { motionTokens, springs } from "@/lib/client/motion";
import { cn } from "@/lib/client/theme";
import type { Task, Track } from "@/lib/types";
import { PencilIcon } from "@/components/icons";
import { TickBox } from "@/components/ui/TickBox";

export function TaskRow({
  task,
  track,
  color,
  disabled,
  checkboxRef,
  onToggle,
  onEdit,
}: {
  task: Task;
  track: Track | undefined;
  color: string;
  disabled: boolean;
  checkboxRef: (element: HTMLInputElement | null) => void;
  onToggle: (task: Task, nextDone: boolean) => void;
  onEdit: (task: Task) => void;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.li
      layout={!reduce ? "position" : false}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -motionTokens.distance.xs }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: motionTokens.duration.fast } }}
      transition={springs.snappy}
      className="flex min-h-12 items-center gap-1"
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
      <div className="min-w-0 flex-1 py-2.5">
        {/* Only the title names the checkbox; the details below are read separately. */}
        <label
          htmlFor={`task-${task.id}`}
          className={cn(
            "block cursor-pointer text-[1rem] [overflow-wrap:anywhere] transition-colors duration-200",
            task.done ? "text-faint line-through decoration-faint/60" : "text-chalk",
          )}
        >
          {task.title}
        </label>
        {!task.done ? (
          <span className="mt-0.5 flex items-center gap-2 text-[0.8125rem] text-muted">
            {track ? (
              <span className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: track.color }} />
                <span className="truncate">{track.name}</span>
              </span>
            ) : null}
            <span className="tabular">{task.estMinutes}m</span>
            {task.priority === 1 ? <span className="text-[#ffb0a6]">Must do</span> : null}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        className="btn-icon text-faint hover:text-chalk"
        aria-label={`Edit "${task.title}"`}
        onClick={() => onEdit(task)}
        disabled={disabled}
      >
        <PencilIcon size={15} />
      </button>
    </motion.li>
  );
}
