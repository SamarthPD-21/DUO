"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { addDays } from "@/lib/client/date";
import { errorMessage, type ApiResource } from "@/lib/client/hooks";
import { cn, hexToRgba, MEMBERS } from "@/lib/client/theme";
import type { Task, Track } from "@/lib/types";
import { CelebrationLayer, useCelebration } from "@/components/Celebration";
import {
  CheckIcon,
  ClockIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
} from "@/components/icons";
import {
  EmptyState,
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";

interface TasksPanelProps {
  date: string;
  tracks: Track[];
  tasks: Task[] | null;
  loading: boolean;
  loadError: string | null;
  setTasks: ApiResource<Task[]>["setData"];
  reloadTasks: () => void;
  onChanged: () => void;
}

interface TaskGroup {
  key: string;
  label: string;
  emoji: string;
  color: string | null;
  tasks: Task[];
}

const PRIORITY_STYLE: Record<number, { label: string; className: string }> = {
  1: {
    label: "P1",
    className: "border-rose-400/30 bg-rose-500/10 text-rose-200",
  },
  2: {
    label: "P2",
    className: "border-amber-400/30 bg-amber-500/10 text-amber-200",
  },
  3: {
    label: "P3",
    className: "border-violet-400/30 bg-violet-500/10 text-violet-200",
  },
};

function groupTasks(tasks: Task[], tracks: Track[]): TaskGroup[] {
  const byId = new Map(tracks.map((track) => [track.id, track]));
  const buckets = new Map<number | null, Task[]>();

  for (const task of tasks) {
    const list = buckets.get(task.trackId) ?? [];
    list.push(task);
    buckets.set(task.trackId, list);
  }

  const groups: TaskGroup[] = [];
  const ordered = [...tracks].sort((a, b) => a.sort - b.sort);

  for (const track of ordered) {
    const list = buckets.get(track.id);
    if (list?.length) {
      groups.push({
        key: `track-${track.id}`,
        label: track.name,
        emoji: track.emoji,
        color: track.color,
        tasks: list,
      });
    }
  }

  for (const [trackId, list] of buckets) {
    if (trackId !== null && !byId.has(trackId)) {
      groups.push({
        key: `track-${trackId}`,
        label: "Track",
        emoji: "🎯",
        color: null,
        tasks: list,
      });
    }
  }

  const untracked = buckets.get(null);
  if (untracked?.length) {
    groups.push({
      key: "untracked",
      label: "Loose bricks",
      emoji: "🧩",
      color: null,
      tasks: untracked,
    });
  }

  return groups;
}

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.createdAt - b.createdAt;
  });
}

export default function TasksPanel({
  date,
  tracks,
  tasks,
  loading,
  loadError,
  setTasks,
  reloadTasks,
  onChanged,
}: TasksPanelProps) {
  const { celebrate, burst, toast } = useCelebration();
  const [title, setTitle] = useState("");
  const [trackId, setTrackId] = useState("");
  const [estMinutes, setEstMinutes] = useState("25");
  const [priority, setPriority] = useState("2");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const list = tasks ?? [];
  const done = list.filter((task) => task.done).length;
  const groups = groupTasks(list, tracks);
  const carryTarget = addDays(date, -1);

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || busy) return;

    setBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      await api.createTask({
        date,
        title: trimmed,
        trackId: trackId ? Number(trackId) : null,
        estMinutes: Number(estMinutes) > 0 ? Number(estMinutes) : 25,
        priority: (Number(priority) as 1 | 2 | 3) ?? 2,
      });
      setTitle("");
      reloadTasks();
      onChanged();
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(task: Task, nextDone: boolean) {
    setActionError(null);
    setTasks((previous) =>
      previous
        ? previous.map((item) =>
            item.id === task.id
              ? { ...item, done: nextDone, doneAt: nextDone ? new Date().getTime() : null }
              : item,
          )
        : previous,
    );

    if (nextDone) celebrate();

    try {
      await api.updateTask(task.id, { done: nextDone });
      onChanged();
    } catch (caught) {
      setActionError(errorMessage(caught));
      reloadTasks();
    }
  }

  async function handleDelete(task: Task) {
    setActionError(null);
    setTasks((previous) =>
      previous ? previous.filter((item) => item.id !== task.id) : previous,
    );
    try {
      await api.deleteTask(task.id);
      onChanged();
    } catch (caught) {
      setActionError(errorMessage(caught));
      reloadTasks();
    }
  }

  async function handleCarryOver() {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const result = await api.carryOver(carryTarget, date);
      setNotice(
        result.moved > 0
          ? `Moved ${result.moved} unfinished ${result.moved === 1 ? "task" : "tasks"} into today.`
          : "Nothing to carry. Yesterday was clean.",
      );
      reloadTasks();
      onChanged();
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard>
      <CelebrationLayer burst={burst} toast={toast} />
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
            disabled={busy}
          >
            <SparklesIcon size={14} />
            Bring yesterday&apos;s unfinished
          </button>
        }
      />

      <form onSubmit={handleAdd} className="mb-4 flex flex-wrap gap-2">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What needs doing?"
          aria-label="Task title"
          maxLength={200}
          className="field min-w-0 flex-1 basis-44"
        />
        <select
          value={trackId}
          onChange={(event) => setTrackId(event.target.value)}
          aria-label="Track"
          className="field w-[8.5rem]"
        >
          <option value="">No track</option>
          {tracks.map((track) => (
            <option key={track.id} value={track.id}>
              {track.emoji} {track.name}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={5}
          max={600}
          step={5}
          value={estMinutes}
          onChange={(event) => setEstMinutes(event.target.value)}
          aria-label="Estimated minutes"
          className="field w-20"
        />
        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
          aria-label="Priority"
          className="field w-[4.6rem]"
        >
          <option value="1">P1</option>
          <option value="2">P2</option>
          <option value="3">P3</option>
        </select>
        <button
          type="submit"
          className="btn-primary px-3.5 py-2.5"
          disabled={busy || title.trim().length === 0}
          aria-label="Add task"
        >
          <PlusIcon size={16} />
          Add
        </button>
      </form>

      {actionError ? (
        <div className="mb-3">
          <ErrorNote message={actionError} onRetry={() => setActionError(null)} />
        </div>
      ) : null}

      {notice ? (
        <p className="mb-3 rounded-lg border border-emerald-400/20 bg-emerald-500/[0.08] px-3 py-2 text-xs font-medium text-emerald-200">
          {notice}
        </p>
      ) : null}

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
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className="grid size-7 place-items-center rounded-lg border text-sm"
                    style={{
                      borderColor: hexToRgba(group.color ?? "#8b5cf6", 0.25),
                      backgroundColor: hexToRgba(group.color ?? "#8b5cf6", 0.1),
                    }}
                    aria-hidden="true"
                  >
                    {group.emoji}
                  </span>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-white/60">
                    {group.label}
                  </h3>
                  <span className="text-[0.68rem] tabular-nums text-white/30">
                    {groupDone}/{group.tasks.length}
                  </span>
                  <span className="h-px flex-1 bg-white/[0.06]" aria-hidden="true" />
                </div>

                <ul className="space-y-1.5">
                  {sortTasks(group.tasks).map((task) => {
                    const priorityStyle = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE[2];
                    return (
                      <li
                        key={task.id}
                        className={cn(
                          "group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition",
                          task.done
                            ? "border-white/[0.05] bg-white/[0.015]"
                            : "border-white/[0.07] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.045]",
                        )}
                      >
                        <input
                          id={`task-${task.id}`}
                          type="checkbox"
                          checked={task.done}
                          onChange={(event) =>
                            void handleToggle(task, event.target.checked)
                          }
                          aria-label={`Mark "${task.title}" ${task.done ? "not done" : "done"}`}
                          className="size-5 shrink-0 cursor-pointer rounded-md border-white/20 bg-white/5 accent-emerald-400"
                        />
                        <label
                          htmlFor={`task-${task.id}`}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
                        >
                          <span
                            className={cn(
                              "truncate text-sm",
                              task.done
                                ? "text-white/35 line-through"
                                : "font-medium text-white",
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
                        <span className="hidden shrink-0 items-center gap-1 text-[0.7rem] tabular-nums text-white/35 sm:flex">
                          <ClockIcon size={12} />
                          {task.estMinutes}m
                        </span>
                        <button
                          type="button"
                          className="grid size-8 shrink-0 place-items-center rounded-lg text-white/25 transition hover:bg-rose-500/10 hover:text-rose-300"
                          aria-label={`Delete "${task.title}"`}
                          onClick={() => void handleDelete(task)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {list.length > 0 ? (
        <p className="mt-5 flex items-center gap-1.5 text-[0.7rem] text-white/30">
          <span
            className="size-1.5 rounded-full"
            style={{ backgroundColor: MEMBERS.samu.accent }}
            aria-hidden="true"
          />
          Personal list, team score. Everything here feeds the same XP bar.
        </p>
      ) : null}
    </SectionCard>
  );
}
