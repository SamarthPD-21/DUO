"use client";

import { api } from "@/lib/client/api";
import { addDays } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import type { Task } from "@/lib/types";
import { ErrorNote } from "@/components/ui";

/** Shown only while the day before still has unfinished tasks: one line, one tap to bring them over. */
export function CarryOverBanner({ date, onMoved }: { date: string; onMoved: () => void }) {
  const from = addDays(date, -1);
  const yesterday = useApi<Task[]>(`tasks:${from}`, () => api.getTasks(from));
  const carry = useAsyncAction();
  const left = (yesterday.data ?? []).filter((task) => !task.done).length;

  if (left === 0 && !carry.error) return null;

  return (
    <div className="mb-3">
      {left > 0 ? (
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line px-3 py-1.5 text-sm text-soft">
          <span>{left} left from yesterday.</span>
          <button
            type="button"
            className="btn-ghost min-h-9 px-3 text-xs"
            disabled={carry.pending}
            onClick={() =>
              void carry.run(async () => {
                await api.carryOver(from, date);
                yesterday.reload();
                onMoved();
              })
            }
          >
            Bring them
          </button>
        </div>
      ) : null}
      {carry.error ? <ErrorNote message={carry.error} onDismiss={carry.reset} /> : null}
    </div>
  );
}
