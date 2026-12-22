"use client";

import { useCallback, useState } from "react";
import type { Day, Task } from "@/shared/types";
import { api, isAbort } from "@/client/core/api";
import { em, type Notice } from "./flags";
import type { ConfirmedTick } from "./useFlourish";

const PIN_LIMIT = 3;

/**
 * Task mutations for Today. Every action refreshes afterwards and reports
 * through `notify`. Confirmed completions are handed to `onTick` so the wall
 * can choose one flourish; reopening a task cancels anything pending.
 */
export function useTaskActions({
  day,
  refresh,
  notify,
  onTick,
  onReopen,
}: {
  day: Day;
  refresh: () => Promise<unknown>;
  notify: (n: Notice | null) => void;
  onTick: (tick: ConfirmedTick) => void;
  onReopen: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [undo, setUndo] = useState<Task | null>(null);

  const run = useCallback(
    async (key: string, fn: () => Promise<void>) => {
      setBusy(key);
      notify(null);
      try {
        await fn();
      } catch (e) {
        if (!isAbort(e)) notify({ kind: "err", text: em(e) });
      } finally {
        setBusy(null);
      }
    },
    [notify],
  );

  function toggle(task: Task) {
    void run(`task-${task.id}`, async () => {
      const r = await api.updateTask(task.id, { done: !task.done });
      if (!task.done && r.task.done) {
        onTick({ taskId: task.id, drawMark: r.drawMark });
        setUndo(task);
        notify({ kind: "ok", text: "Task done." });
      } else if (task.done) {
        onReopen();
        setUndo(null);
        notify({ kind: "ok", text: "Task reopened." });
      }
      await refresh();
    });
  }

  function undoLast() {
    const t = undo;
    if (!t) return;
    setUndo(null);
    onReopen();
    void run(`task-${t.id}`, async () => {
      await api.updateTask(t.id, { done: false });
      await refresh();
      notify({ kind: "ok", text: "Task reopened." });
    });
  }

  async function add(title: string): Promise<boolean> {
    let ok = false;
    await run("add", async () => {
      await api.createTask({
        date: day.date,
        title,
        trackId: null,
        estMinutes: 25,
        priority: 2,
        pinned: false,
      });
      ok = true;
      await refresh();
    });
    return ok;
  }

  /**
   * Moves the chosen tasks to today as one step from the user's view: if any
   * move fails, the ones already moved go back to their original dates.
   */
  async function carry(ids: number[]) {
    const tasks = day.yesterdayOpen.filter((t) => ids.includes(t.id));
    const pinnedToday = day.members[day.me.id].tasks.filter((t) => t.pinned).length;
    const pinnedMoving = tasks.filter((t) => t.pinned).length;
    if (pinnedToday + pinnedMoving > PIN_LIMIT) {
      notify({
        kind: "err",
        text: "Today already has pinned tasks. Unpin some first, or move fewer pinned tasks.",
      });
      return;
    }
    setBusy("carry");
    notify(null);
    const moved: Task[] = [];
    let failure: unknown = null;
    for (const t of tasks) {
      try {
        await api.updateTask(t.id, { date: day.me.today });
        moved.push(t);
      } catch (e) {
        failure = e;
        break;
      }
    }
    const stuck: Task[] = [];
    if (failure) {
      for (const t of moved.reverse()) {
        try {
          await api.updateTask(t.id, { date: t.date });
        } catch {
          stuck.push(t);
        }
      }
    }
    await refresh();
    setBusy(null);
    if (!failure) {
      const text = tasks.length === 1 ? "Moved 1 task to today." : `Moved ${tasks.length} tasks to today.`;
      notify({ kind: "ok", text });
    } else if (stuck.length === 0) {
      notify({ kind: "err", text: `Couldn’t move these tasks, so none were moved. ${em(failure)}` });
    } else {
      const text = `Couldn’t move every task. ${stuck.length} already moved to today; check your list.`;
      notify({ kind: "err", text });
    }
  }

  return { busy, undo, toggle, undoLast, add, carry };
}
