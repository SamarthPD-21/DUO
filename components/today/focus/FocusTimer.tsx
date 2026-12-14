"use client";

import { useCallback, useState } from "react";
import { formatClock, relativeDate } from "@/lib/client/date";
import { useFocusTimer, type FocusTimerController } from "@/lib/client/hooks/useFocusTimer";
import type { ApiResource } from "@/lib/client/hooks/useApi";
import type { FocusSession, Task, Track } from "@/lib/types";
import { PauseIcon, PlayIcon, StopIcon, XIcon } from "@/components/icons";
import { ErrorNote, Skeleton, StatusNote, TrackSelect } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { FocusDisplay } from "./FocusDisplay";
import { FocusSummary } from "./FocusSummary";

function Controls({ controller }: { controller: FocusTimerController }) {
  const { status } = controller;
  if (status === "idle") {
    return (
      <button type="button" className="btn-primary w-full" onClick={controller.start} data-testid="focus-start">
        <PlayIcon size={16} />
        Start focus
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn-primary flex-1"
        onClick={status === "running" ? controller.pause : controller.start}
        data-testid="focus-toggle"
      >
        {status === "running" ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
        {status === "running" ? "Pause" : "Resume"}
      </button>
      <button type="button" className="btn-ghost" onClick={controller.finish} data-testid="focus-finish">
        <StopIcon size={15} />
        Finish
      </button>
      <button type="button" className="btn-icon" aria-label="Cancel focus session" onClick={controller.cancel}>
        <XIcon size={15} />
      </button>
    </div>
  );
}

/**
 * The Focus button on Today and the timer sheet it opens. The timer itself lives in a shared store,
 * so this stays mounted while the sheet is closed: a running session keeps ticking, and sessions
 * that could not be saved (for example while signed out) are sent as soon as the page is back.
 */
export default function FocusTimer({
  date,
  tracks,
  tasks,
  tasksLoaded,
  focus,
  color,
  onLogged,
}: {
  date: string;
  tracks: Track[];
  tasks: Task[];
  tasksLoaded: boolean;
  focus: ApiResource<FocusSession[]>;
  color: string;
  onLogged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const reloadFocus = focus.reload;
  const handleLogged = useCallback(() => {
    reloadFocus();
    onLogged();
  }, [reloadFocus, onLogged]);
  const controller = useFocusTimer({ date, tasks, tasksLoaded, onLogged: handleLogged });
  const { status, trackId, taskId, pendingCount, failed, error, notice } = controller;
  const active = status !== "idle";

  return (
    <>
      <button
        type="button"
        className="btn-ghost w-full justify-center"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-testid="focus-open"
      >
        <PlayIcon size={15} />
        {active ? (
          <span className="tabular">
            {status === "paused" ? "Paused " : "Focusing "}
            {formatClock(controller.remainingSec)}
          </span>
        ) : (
          "Focus"
        )}
      </button>

      <Sheet open={open} title="Focus" onClose={() => setOpen(false)}>
        <FocusDisplay controller={controller} color={color} />

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="min-w-0">
            <label htmlFor="focus-track" className="field-label">Track</label>
            <TrackSelect id="focus-track" value={trackId} onChange={controller.setTrack} tracks={tracks} />
          </div>
          <div className="min-w-0">
            <label htmlFor="focus-task" className="field-label">Task</label>
            <select
              id="focus-task"
              className="field"
              value={taskId ?? ""}
              onChange={(event) => controller.setTask(event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">No task</option>
              {tasks.filter((task) => !task.done).map((task) => (
                <option key={task.id} value={task.id}>{task.title}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <Controls controller={controller} />
        </div>

        <p role="status" className={pendingCount > 0 && !error ? "mt-3 text-xs font-medium text-team-text" : "sr-only"}>
          {pendingCount > 0 && !error ? "Logging your focus…" : ""}
        </p>
        {failed.map((item) => (
          <div
            key={item.id}
            role="status"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs text-[#ffc2ba]"
          >
            <span>
              Could not log {item.minutes} {item.minutes === 1 ? "minute" : "minutes"} for {relativeDate(item.date)}:{" "}
              {item.reason}
            </span>
            <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => controller.dismissFailed(item.id)}>
              Dismiss
            </button>
          </div>
        ))}
        {error ? (
          <div className="mt-3">
            <ErrorNote message={error} onRetry={controller.retry} onDismiss={controller.dismissError} />
          </div>
        ) : null}
        <div className="mt-3"><StatusNote message={notice} tone="info" /></div>

        {focus.loading && !focus.data ? (
          <Skeleton className="mt-4 h-5 w-full" />
        ) : focus.error && !focus.data ? (
          <div className="mt-4"><ErrorNote message={focus.error} onRetry={focus.reload} /></div>
        ) : (
          <FocusSummary date={date} sessions={focus.data ?? []} />
        )}
      </Sheet>
    </>
  );
}
