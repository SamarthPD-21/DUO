"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { addDays } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import { useMe } from "@/lib/client/hooks/useMe";
import { MEMBERS } from "@/lib/client/theme";
import type { Task } from "@/lib/types";
import { useToast } from "@/components/providers/ToastProvider";
import { SparklesIcon } from "@/components/icons";
import { ErrorNote, Skeleton, StatusNote } from "@/components/ui";
import { AddTaskForm } from "./AddTaskForm";
import { TaskRow } from "./TaskRow";
import { groupTasks, sortTasks } from "./taskGroups";
import { useDayDataContext } from "../DayDataContext";

export default function TasksPanel() {
  const { date, tracks, day, onTickConfirmed } = useDayDataContext();
  const {
    data: tasks,
    loading,
    error: loadError,
    reload: reloadTasks,
    setData: setTasks,
  } = day.tasks;
  const onChanged = day.invalidate;
  const me = useMe();
  const color = MEMBERS[me.id].accent;
  const { showUndo, showToast } = useToast();
  const carry = useAsyncAction();
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  const [focusId, setFocusId] = useState<number | null>(null);
  const checkboxRefs = useRef(new Map<number, HTMLInputElement>());
  const titleRef = useRef<HTMLInputElement>(null);
  const currentDate = useRef(date);
  const deleting = useRef(new Set<number>());

  const list = tasks ?? [];
  const done = list.filter((task) => task.done).length;
  const groups = groupTasks(list, tracks);
  const carryTarget = addDays(date, -1);

  useEffect(() => {
    currentDate.current = date;
  }, [date]);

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

  async function handleToggle(task: Task, nextDone: boolean) {
    if (pendingIds.has(task.id)) return;
    setActionError(null);
    setPending(task.id, true);

    setTasks((previous) =>
      previous
        ? previous.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  done: nextDone,
                  doneAt: nextDone ? Date.now() : null,
                }
              : item,
          )
        : previous,
    );

    try {
      const updated = await api.updateTask(task.id, { done: nextDone });
      setTasks((previous) =>
        previous
          ? previous.map((item) => (item.id === updated.id ? updated : item))
          : previous,
      );
      onChanged();
      if (nextDone && currentDate.current === task.date) onTickConfirmed();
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
    setActionError(null);
    const ordered = groups.flatMap((group) => sortTasks(group.tasks));
    const index = ordered.findIndex((item) => item.id === task.id);
    const next = ordered[index + 1] ?? ordered[index - 1];

    setTasks((previous) =>
      previous ? previous.filter((item) => item.id !== task.id) : previous,
    );
    checkboxRefs.current.delete(task.id);
    if (next) setFocusId(next.id);
    else titleRef.current?.focus();

    try {
      await api.deleteTask(task.id);
      onChanged();
      showUndo("Task deleted.", () => {
        void api
          .createTask({
            date: task.date,
            title: task.title,
            trackId: task.trackId,
            estMinutes: task.estMinutes,
            priority: task.priority,
          })
          .then(() => {
            reloadTasks();
            onChanged();
          })
          .catch((caught: unknown) =>
            showToast(errorMessage(caught), { tone: "error" }),
          );
      });
    } catch (caught) {
      setActionError(errorMessage(caught));
      reloadTasks();
    } finally {
      deleting.current.delete(task.id);
    }
  }

  async function handleCarryOver() {
    setNotice(null);
    await carry.run(async () => {
      const result = await api.carryOver(carryTarget, date);
      setNotice(
        result.moved > 0
          ? `Moved ${result.moved} unfinished ${result.moved === 1 ? "task" : "tasks"} into today.`
          : "Nothing to carry. Yesterday was clean.",
      );
      reloadTasks();
      onChanged();
    });
  }

  return (
    <section aria-labelledby="tasks-heading">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="tasks-heading" className="font-display text-lg font-semibold">
          Tasks
          {list.length > 0 ? (
            <span className="tabular ml-2 text-sm font-normal text-faint">{done}/{list.length}</span>
          ) : null}
        </h2>
        <button type="button" className="chip" onClick={handleCarryOver} disabled={carry.pending}>
          <SparklesIcon size={14} />
          Bring yesterday&apos;s unfinished
        </button>
      </div>

      <AddTaskForm
        date={date}
        tracks={tracks}
        titleInputRef={titleRef}
        onAdded={() => {
          reloadTasks();
          onChanged();
        }}
      />

      {actionError ? (
        <div className="mb-3"><ErrorNote message={actionError} onDismiss={() => setActionError(null)} /></div>
      ) : null}
      {carry.error ? (
        <div className="mb-3"><ErrorNote message={carry.error} onDismiss={carry.reset} /></div>
      ) : null}
      <StatusNote message={notice} />

      {loadError && !tasks ? (
        <ErrorNote message={loadError} onRetry={reloadTasks} />
      ) : loading && !tasks ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-12 w-full" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <p className="border-y border-line py-6 text-center text-sm text-faint">
          No tasks for this day yet. The first one is the hardest; make it small.
        </p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const groupDone = group.tasks.filter((task) => task.done).length;
            return (
              <div key={group.key}>
                <h3 className="flex items-center gap-2 pb-1 text-xs font-medium text-muted">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ backgroundColor: group.color ?? "var(--color-faint)" }}
                  />
                  {group.label}
                  <span className="tabular text-faint">{groupDone}/{group.tasks.length}</span>
                </h3>
                <ul className="divide-y divide-line border-y border-line">
                  <AnimatePresence initial={false}>
                    {sortTasks(group.tasks).map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        color={color}
                        disabled={pendingIds.has(task.id)}
                        checkboxRef={(element) => {
                          if (element) checkboxRefs.current.set(task.id, element);
                        }}
                        onToggle={(item, nextDone) => {
                          void handleToggle(item, nextDone);
                        }}
                        onDelete={(item) => {
                          void handleDelete(item);
                        }}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
