"use client";

import { useCallback, useState } from "react";
import { relativeDate } from "@/lib/client/date";
import { useFocusTimer } from "@/lib/client/hooks/useFocusTimer";
import type { ApiResource } from "@/lib/client/hooks/useApi";
import type { FocusSession, Task, Track } from "@/lib/types";
import {
  ClockIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
  XIcon,
} from "@/components/icons";
import {
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
  StatusNote,
  TrackSelect,
} from "@/components/ui";
import { FocusDisplay } from "./FocusDisplay";
import { FocusSummary } from "./FocusSummary";

export default function FocusTimer({
  date,
  tracks,
  tasks,
  tasksLoading,
  focus,
  onLogged,
}: {
  date: string;
  tracks: Track[];
  tasks: Task[];
  tasksLoading: boolean;
  focus: ApiResource<FocusSession[]>;
  onLogged: () => void;
}) {
  const [custom, setCustom] = useState("60");
  const [customError, setCustomError] = useState<string | null>(null);

  const reloadFocus = focus.reload;
  const handleLogged = useCallback(() => {
    reloadFocus();
    onLogged();
  }, [reloadFocus, onLogged]);

  const controller = useFocusTimer({
    date,
    tasks,
    tasksLoading,
    onLogged: handleLogged,
  });

  const { status, trackId, taskId, pendingCount, failed, error, notice } =
    controller;
  const canEdit = status === "idle";

  function applyCustom() {
    const minutes = Number(custom);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 240) {
      setCustomError("Pick a duration between 1 and 240 minutes.");
      return;
    }
    setCustomError(null);
    const safe = Math.round(minutes);
    setCustom(String(safe));
    controller.setDurationMinutes(safe);
  }

  return (
    <SectionCard>
      <SectionHeader
        icon={<ClockIcon size={17} />}
        title="Focus timer"
        hint={`${relativeDate(date)} · one session at a time`}
      />

      <FocusDisplay
        controller={controller}
        custom={custom}
        customError={customError}
        onCustomChange={(value) => {
          setCustom(value);
          setCustomError(null);
        }}
        onApplyCustom={applyCustom}
      />

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor="focus-track" className="field-label">
            Track
          </label>
          <TrackSelect
            id="focus-track"
            value={trackId}
            onChange={controller.setTrack}
            tracks={tracks}
            label="Focus track"
          />
        </div>
        <div>
          <label htmlFor="focus-task" className="field-label">
            Task (optional)
          </label>
          <select
            id="focus-task"
            className="field"
            value={taskId ?? ""}
            onChange={(event) =>
              controller.setTask(
                event.target.value ? Number(event.target.value) : null,
              )
            }
          >
            <option value="">No task</option>
            {tasks
              .filter((task) => !task.done)
              .map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {status === "idle" ? (
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={controller.start}
            data-testid="focus-start"
          >
            <PlayIcon size={16} />
            Start focus
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={status === "running" ? controller.pause : controller.start}
              data-testid="focus-toggle"
            >
              {status === "running" ? (
                <>
                  <PauseIcon size={16} />
                  Pause
                </>
              ) : (
                <>
                  <PlayIcon size={16} />
                  Resume
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={controller.finish}
              data-testid="focus-finish"
            >
              <StopIcon size={15} />
              Finish
            </button>
            <button
              type="button"
              className="btn-icon"
              aria-label="Cancel focus session"
              onClick={controller.cancel}
            >
              <XIcon size={15} />
            </button>
          </>
        )}
      </div>

      {canEdit ? (
        <p className="mt-2 text-2xs text-faint">
          Changing the duration resets the ready timer.
        </p>
      ) : null}

      <p
        role="status"
        className={
          pendingCount > 0 && !error
            ? "mt-3 text-xs font-medium text-emerald-300"
            : "sr-only"
        }
      >
        {pendingCount > 0 && !error ? "Logging your focus…" : ""}
      </p>

      {failed.length > 0 ? (
        <div className="mt-3 space-y-2">
          {failed.map((item) => (
            <div
              key={item.id}
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/20 bg-rose-500/[0.08] px-3.5 py-2.5 text-xs text-rose-200"
            >
              <span>
                Could not log {item.minutes}{" "}
                {item.minutes === 1 ? "minute" : "minutes"} for{" "}
                {relativeDate(item.date)}: {item.reason}
              </span>
              <button
                type="button"
                className="btn-ghost px-2.5 py-1 text-xs"
                onClick={() => controller.dismissFailed(item.id)}
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="mt-3">
          <ErrorNote
            message={error}
            onRetry={controller.retry}
            onDismiss={controller.dismissError}
          />
        </div>
      ) : null}

      <div className="mt-3">
        <StatusNote message={notice} tone="info" />
      </div>

      {focus.loading && !focus.data ? (
        <Skeleton className="mt-4 h-[4.5rem] w-full" />
      ) : focus.error && !focus.data ? (
        <div className="mt-4">
          <ErrorNote message={focus.error} onRetry={focus.reload} />
        </div>
      ) : (
        <FocusSummary date={date} sessions={focus.data ?? []} />
      )}
    </SectionCard>
  );
}
