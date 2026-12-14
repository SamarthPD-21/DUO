"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client/api";
import { errorMessage, type ApiResource } from "@/lib/client/hooks/useApi";
import type { Task, Track } from "@/lib/types";
import { useToast } from "@/components/providers/ToastProvider";
import { ErrorNote, Skeleton } from "@/components/ui";
import { AddTaskForm } from "./AddTaskForm";
import { CarryOverBanner } from "./CarryOverBanner";
import { TaskRow } from "./TaskRow";
import { TaskSheet } from "./TaskSheet";
import { sortTasks } from "./sortTasks";

/**
 * One flat list, most important first. Tasks that were already done when the day loaded fold into
 * "n done"; a task ticked now stays in place so focus and the tick animation are not lost.
 * Mount with `key={date}`.
 */
export default function TasksPanel({
  date,
  tracks,
  tasks: resource,
  color,
  onChanged,
  onTickConfirmed,
  action,
}: {
  date: string;
  tracks: Track[];
  tasks: ApiResource<Task[]>;
  color: string;
  onChanged: () => void;
  onTickConfirmed: () => void;
  action?: ReactNode;
}) {
  const { data: tasks, loading, error: loadError, reload: reloadTasks, setData: setTasks } = resource;
  const { showUndo, showToast } = useToast();
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  const [tickedNow, setTickedNow] = useState<Set<number>>(new Set());
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [focusId, setFocusId] = useState<number | null>(null);
  const checkboxRefs = useRef(new Map<number, HTMLInputElement>());
  const titleRef = useRef<HTMLInputElement>(null);
  const deleting = useRef(new Set<number>());

  const list = sortTasks(tasks ?? []);
  const doneCount = list.filter((task) => task.done).length;
  const folded = list.filter((task) => task.done && !tickedNow.has(task.id));
  const shown = showDone ? list : list.filter((task) => !folded.includes(task));
  const trackById = new Map(tracks.map((track) => [track.id, track]));

  useEffect(() => {
    if (focusId === null) return;
    checkboxRefs.current.get(focusId)?.focus();
  }, [focusId]);

  function setPending(id: number, pending: boolean) {
    setPendingIds((previous) => {
      const next = new Set(previous);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function replace(updated: Task) {
    setTasks((previous) => (previous ? previous.map((item) => (item.id === updated.id ? updated : item)) : previous));
  }

  async function handleToggle(task: Task, nextDone: boolean) {
    if (pendingIds.has(task.id)) return;
    setActionError(null);
    setPending(task.id, true);
    if (nextDone) setTickedNow((previous) => new Set(previous).add(task.id));
    replace({ ...task, done: nextDone, doneAt: nextDone ? Date.now() : null });
    try {
      replace(await api.updateTask(task.id, { done: nextDone }));
      onChanged();
      if (nextDone) onTickConfirmed();
    } catch (caught) {
      setActionError(errorMessage(caught));
      reloadTasks();
    } finally {
      setPending(task.id, false);
    }
  }

  async function handleDelete(task: Task) {
    // The row stays on screen for its exit animation; a second tap must not delete twice.
    if (deleting.current.has(task.id)) return;
    deleting.current.add(task.id);
    setEditing(null);
    setActionError(null);
    const index = shown.findIndex((item) => item.id === task.id);
    const next = shown[index + 1] ?? shown[index - 1];
    setTasks((previous) => (previous ? previous.filter((item) => item.id !== task.id) : previous));
    checkboxRefs.current.delete(task.id);
    if (next) setFocusId(next.id);
    else titleRef.current?.focus();

    try {
      await api.deleteTask(task.id);
      onChanged();
      showUndo("Task deleted.", () => {
        const { date: day, title, trackId, estMinutes, priority } = task;
        void api
          .createTask({ date: day, title, trackId, estMinutes, priority })
          .then(() => {
            reloadTasks();
            onChanged();
          })
          .catch((caught: unknown) => showToast(errorMessage(caught), { tone: "error" }));
      });
    } catch (caught) {
      setActionError(errorMessage(caught));
      reloadTasks();
    } finally {
      deleting.current.delete(task.id);
    }
  }

  const refresh = () => {
    reloadTasks();
    onChanged();
  };

  return (
    <section aria-labelledby="tasks-heading">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 id="tasks-heading" className="font-display text-lg font-semibold">Tasks</h2>
          {list.length > 0 ? <span className="tabular text-sm text-faint">{doneCount}/{list.length}</span> : null}
        </div>
        {action}
      </div>

      <CarryOverBanner date={date} onMoved={refresh} />
      <AddTaskForm date={date} tracks={tracks} titleInputRef={titleRef} onAdded={refresh} />

      {actionError ? (
        <div className="mb-3"><ErrorNote message={actionError} onDismiss={() => setActionError(null)} /></div>
      ) : null}

      {loadError && !tasks ? (
        <ErrorNote message={loadError} onRetry={reloadTasks} />
      ) : loading && !tasks ? (
        <div className="space-y-2.5">
          {[0, 1].map((row) => <Skeleton key={row} className="h-12 w-full" />)}
        </div>
      ) : list.length > 0 ? (
        <>
          <ul className="divide-y divide-line border-y border-line">
            <AnimatePresence initial={false}>
              {shown.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  track={task.trackId === null ? undefined : trackById.get(task.trackId)}
                  color={color}
                  disabled={pendingIds.has(task.id)}
                  checkboxRef={(element) => {
                    if (element) checkboxRefs.current.set(task.id, element);
                  }}
                  onToggle={(item, nextDone) => void handleToggle(item, nextDone)}
                  onEdit={setEditing}
                />
              ))}
            </AnimatePresence>
          </ul>
          {folded.length > 0 ? (
            <button
              type="button"
              className="mt-1 min-h-11 rounded-md px-1 text-sm text-muted hover:text-chalk"
              aria-expanded={showDone}
              onClick={() => setShowDone((open) => !open)}
            >
              {showDone ? "Hide done" : `${folded.length} done`}
            </button>
          ) : null}
        </>
      ) : null}

      <TaskSheet
        task={editing}
        tracks={tracks}
        onClose={() => setEditing(null)}
        onSaved={(updated) => {
          replace(updated);
          setEditing(null);
          onChanged();
        }}
        onDelete={(task) => void handleDelete(task)}
      />
    </section>
  );
}
