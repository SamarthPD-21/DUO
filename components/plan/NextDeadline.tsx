"use client";

import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import type { Deadline } from "@/lib/types";
import { ChevronRightIcon } from "@/components/icons";

function daysLabel(days: number): string {
  if (days === 0) return "today";
  return days === 1 ? "1 day" : `${days} days`;
}

/** One line under the agenda: the closest deadline still ahead. Tapping it opens the Deadlines tab. */
export function NextDeadline({ onOpen }: { onOpen: () => void }) {
  const deadlines = useApi<Deadline[]>("deadlines", () => api.getDeadlines());
  const next = (deadlines.data ?? [])
    .filter((deadline) => deadline.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];
  if (!next) return null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-12 w-full items-center gap-3 border-t border-line pt-3 text-left"
      data-testid="next-deadline"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-faint">Next deadline</span>
        <span className="block truncate text-sm font-medium text-chalk">{next.title}</span>
      </span>
      <span className="tabular shrink-0 text-sm text-soft">{daysLabel(next.daysLeft)}</span>
      <ChevronRightIcon size={14} className="shrink-0 text-faint" />
    </button>
  );
}
