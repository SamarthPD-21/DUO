"use client";

import Link from "next/link";
import { MEMBERS } from "@/lib/client/theme";
import type { Me } from "@/lib/types";
import { ChevronRightIcon } from "@/components/icons";
import { CheersBell } from "@/components/shell/CheersBell";
import type { Progress } from "./dayProgress";

/** Partner status row with a direct cheer action. Opens the team view; the cheer control opens the inbox. */
export function PartnerStrip({
  me,
  progress,
  dsa,
  mission,
}: {
  me: Me;
  progress: Progress;
  dsa: { solved: number; target: number } | null;
  mission: string;
}) {
  const other = MEMBERS[me.partner.id];

  return (
    <div
      className="flex min-h-14 items-center gap-2 rounded-2xl border border-line px-3 py-2 transition-colors duration-150 hover:border-line-strong"
      data-testid="partner-strip"
      data-done={progress.done}
      data-total={progress.total}
    >
      <Link href="/duo" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-1">
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: other.accent }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-chalk">
            <span className="font-medium">{other.nickname}</span>
            <span className="text-muted">
              {dsa && dsa.target > 0 ? ` · ${Math.min(dsa.solved, dsa.target)}/${dsa.target} solved` : ""}
              {` · ${progress.done} of ${progress.total} done`}
            </span>
          </span>
          {mission ? <span className="block truncate text-[0.8125rem] text-muted">{mission}</span> : null}
        </span>
        <ChevronRightIcon size={16} className="shrink-0 text-faint" />
        <span className="sr-only">Open the team view</span>
      </Link>
      <CheersBell
        me={me}
        trigger={({ onClick, unread, label }) => (
          <button
            type="button"
            data-testid="cheer-bell"
            aria-label={label}
            aria-haspopup="dialog"
            aria-controls="cheers-dialog"
            onClick={onClick}
            className="relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-line bg-surface-2/60 px-3 text-sm font-medium text-soft transition-colors duration-150 hover:border-line-strong hover:text-chalk"
          >
            <span>Cheer</span>
            {unread > 0 ? (
              <span className="flex items-center" aria-hidden="true">
                <span className="size-2 rounded-full bg-team" />
              </span>
            ) : null}
            {unread > 0 ? <span className="sr-only">{unread} unread</span> : null}
          </button>
        )}
      />
    </div>
  );
}
