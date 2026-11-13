"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { addDays } from "@/lib/client/date";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import { hexToRgba, MEMBERS } from "@/lib/client/theme";
import type { Task } from "@/lib/types";
import { useToast } from "@/components/providers/ToastProvider";
import { CheckIcon, SparklesIcon } from "@/components/icons";
import {
  EmptyState,
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
  StatusNote,
  GroupHeader,
} from "@/components/ui";
import { AddTaskForm } from "./AddTaskForm";
import { TaskRow } from "./TaskRow";
import { groupTasks, sortTasks } from "./taskGroups";
import { useDayDataContext } from "../DayDataContext";

export default function TasksPanel() {
  const { date, tracks, day } = useDayDataContext();
  const {
    data: tasks,
    loading,
    error: loadError,
    reload: reloadTasks,
    setData: setTasks,
  } = day.tasks;
  const onChanged = day.invalidate;
  const { celebrate, showUndo, showToast } = useToast();
  const carry = useAsyncAction();
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  const [focusId, setFocusId] = useState<number | null>(null);
  const checkboxRefs = useRef(new Map<number, HTMLInputElement>());
  const titleRef = useRef<HTMLInputElement>(null);

  const list = tasks ?? [];
  const done = list.filter((task) => task.done).length;
  const groups = groupTasks(list, tracks);
  const carryTarget = addDays(date, -1);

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
      if (nextDone) celebrate();
    } catch (caught) {
      setActionError(errorMessage(caught));
      reloadTasks();
    } finally {
      setPending(task.id, false);
    }
  }

  async function handleDelete(task: Task) {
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
    <SectionCard>
      <SectionHeader
        icon={<CheckIcon size={17} />}
        title="My tasks"
        hint={
          list.length > 0
            ? `${done} of ${list.length} done · every tick is a brick`
            : "One clear list. One focused day."
        }
        action={
          <button
            type="button"
            className="btn-ghost px-3 py-1.5 text-xs"
            onClick={handleCarryOver}
            disabled={carry.pending}
          >
            <SparklesIcon size={14} />
            Bring yesterday&apos;s unfinished
          </button>
        }
      />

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
        <div className="mb-3">
          <ErrorNote message={actionError} onDismiss={() => setActionError(null)} />
        </div>
      ) : null}

      {carry.error ? (
        <div className="mb-3">
          <ErrorNote message={carry.error} onDismiss={carry.reset} />
        </div>
      ) : null}

      <div className="mb-3">
        <StatusNote message={notice} />
      </div>

      {loadError && !tasks ? (
        <ErrorNote message={loadError} onRetry={reloadTasks} />
      ) : loading && !tasks ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-12 w-full" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          emoji="🧱"
          title="Blank page. Perfect."
          hint="Add the first brick above. Momentum starts embarrassingly small — that's the point."
        />
      ) : (
        <div className="space-y-5">
          {groups.map((group) => {
            const groupDone = group.tasks.filter((task) => task.done).length;
            return (
              <div key={group.key}>
                <GroupHeader
                  emoji={group.emoji}
                  label={group.label}
                  count={`${groupDone}/${group.tasks.length}`}
                  color={group.color}
                  as="h3"
                />
                <ul className="space-y-1.5">
                  {sortTasks(group.tasks).map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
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
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {list.length > 0 ? (
        <p className="mt-5 flex items-center gap-1.5 text-2xs text-faint">
          <span
            className="size-1.5 rounded-full"
            style={{ backgroundColor: hexToRgba(MEMBERS.samu.accent, 1) }}
            aria-hidden="true"
          />
          Personal list, team score. Everything here feeds the same XP bar.
        </p>
      ) : null}
    </SectionCard>
  );
}
