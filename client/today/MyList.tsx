"use client";

import { useState } from "react";
import type { Day, Task } from "@/shared/types";
import { useDraftGuard } from "@/client/core/live";
import { TaskRows } from "./TaskRows";
import { TaskEditSheet } from "./TaskEditSheet";
import { CarrySheet } from "./CarrySheet";
import { QuickTimer } from "@/client/timer/QuickTimer";
import { useTaskActions } from "./useTaskActions";
import type { Notice } from "./flags";
import type { ConfirmedTick } from "./useFlourish";

const DONE_SUMMARY =
  "flex min-h-[44px] cursor-pointer list-none items-center text-[0.875rem] font-semibold text-graphite";

function sortOpen(tasks: Task[]) {
  const open = tasks.filter((t) => !t.done);
  const pinned = open.filter((t) => t.pinned).sort((a, b) => a.sort - b.sort || a.id - b.id);
  const rest = open.filter((t) => !t.pinned).sort((a, b) => a.priority - b.priority || a.id - b.id);
  return pinned.concat(rest);
}

function sortDone(tasks: Task[]) {
  return tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || b.id - a.id);
}

function AddTask({ disabled, onAdd }: { disabled: boolean; onAdd: (title: string) => Promise<boolean> }) {
  const [title, setTitle] = useState("");
  useDraftGuard(title.trim().length > 0);
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = title.trim();
        if (!v) return;
        void onAdd(v).then((ok) => {
          if (ok) setTitle((cur) => (cur.trim() === v ? "" : cur));
        });
      }}
    >
      <div className="min-w-0 flex-1">
        <label className="sr-only" htmlFor="new-task">
          Add a task
        </label>
        <input
          id="new-task"
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="+ Add a task"
          maxLength={200}
        />
      </div>
      <button className="btn-primary" type="submit" disabled={disabled || !title.trim()}>
        Add
      </button>
    </form>
  );
}

export function MyList({
  day,
  refresh,
  notify,
  onTick,
  onReopen,
  onFocus,
}: {
  day: Day;
  refresh: () => Promise<unknown>;
  notify: (n: Notice | null) => void;
  onTick: (tick: ConfirmedTick) => void;
  onReopen: () => void;
  onFocus: () => void;
}) {
  const meId = day.me.id;
  const isToday = day.date === day.me.today;
  const isFuture = day.date > day.me.today;
  const canComplete = !isFuture;
  const tracks = day.tracks.filter((t) => t.userId === meId);
  const tasks = day.members[meId].tasks;
  const open = sortOpen(tasks);
  const done = sortDone(tasks);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [carryOpen, setCarryOpen] = useState(false);
  const actions = useTaskActions({ day, refresh, notify, onTick, onReopen });

  const rowProps = {
    tracks,
    busy: actions.busy,
    canComplete,
    onToggle: (t: Task) => {
      if (canComplete) actions.toggle(t);
    },
    onOpen: setEditTask,
  };

  return (
    <section aria-label="My list" className="space-y-2">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">My list</h2>
        {!isFuture ? (
          <button type="button" className="btn-link" onClick={onFocus}>
            Focus
          </button>
        ) : (
          <span className="meta">Planning only</span>
        )}
      </div>

      {!isFuture ? <QuickTimer day={day} onOpenFocus={onFocus} /> : null}

      {actions.undo && canComplete ? (
        <div className="flex items-center justify-between gap-3 border border-rule px-3">
          <p className="text-[0.875rem] text-graphite">Task completed.</p>
          <button type="button" className="btn-link" onClick={actions.undoLast}>
            Undo
          </button>
        </div>
      ) : null}

      {/* All open tasks in one uninterrupted list */}
      <TaskRows tasks={open} {...rowProps} />

      <AddTask disabled={actions.busy === "add"} onAdd={actions.add} />

      {/* Contest reminders and other agenda items have a stable home here */}
      {day.focus.length > 0 ? (
        <p className="meta text-pine">Focus sessions saved: {day.focus.length}</p>
      ) : null}

      {/* Done disclosure and the existing carry-over controls */}
      {done.length > 0 ? (
        <details>
          <summary className={DONE_SUMMARY}>Done ({done.length})</summary>
          <TaskRows tasks={done} {...rowProps} />
        </details>
      ) : null}

      {isToday && day.yesterdayOpen.length > 0 ? (
        <button
          type="button"
          className="btn-link"
          disabled={actions.busy === "carry"}
          onClick={() => setCarryOpen(true)}
        >
          From yesterday ({day.yesterdayOpen.length})
        </button>
      ) : null}

      <TaskEditSheet
        task={editTask}
        tracks={tracks}
        canComplete={canComplete}
        onClose={() => setEditTask(null)}
        onSaved={refresh}
      />
      <CarrySheet
        open={carryOpen}
        tasks={day.yesterdayOpen}
        onClose={() => setCarryOpen(false)}
        onMove={(ids) => {
          setCarryOpen(false);
          void actions.carry(ids);
        }}
      />
    </section>
  );
}
