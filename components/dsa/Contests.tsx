"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { haptic } from "@/lib/client/motion";
import { cn, MEMBERS } from "@/lib/client/theme";
import { ErrorNote } from "@/components/ui";
import type { Contest, UserId } from "@/lib/types";
import { countdown, formatDuration, JUDGE_NAME } from "./format";
import { ExternalIcon } from "./icons";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

function ContestRow({
  contest,
  me,
  now,
  onToggle,
}: {
  contest: Contest;
  me: UserId;
  now: number;
  onToggle: (contest: Contest, going: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const going = contest.going.includes(me);
  const soon = contest.startsAt - now < 3 * 3600_000;

  async function toggle() {
    setBusy(true);
    haptic();
    try {
      await onToggle(contest, !going);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex items-start gap-3 py-3.5" data-testid="contest-row">
      <div className="min-w-0 flex-1">
        <a href={contest.url} target="_blank" rel="noreferrer"
          className="inline-flex max-w-full items-center gap-1.5 font-medium text-chalk hover:underline">
          <span className="truncate">{contest.name}</span>
          <ExternalIcon size={13} className="shrink-0 text-faint" />
          <span className="sr-only"> (opens {JUDGE_NAME[contest.platform]})</span>
        </a>
        <p className="mt-0.5 text-xs text-muted">
          {JUDGE_NAME[contest.platform]} · {WHEN.format(contest.startsAt)} · {formatDuration(contest.durationS)}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs">
          <span className={cn("font-semibold tabular", soon ? "text-samu-text" : "text-soft")}>
            {countdown(contest.startsAt, contest.durationS, now)}
          </span>
          {contest.going.map((who) => (
            <span key={who} className="inline-flex items-center gap-1 text-muted">
              <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: MEMBERS[who].accent }} />
              {MEMBERS[who].nickname} is in
            </span>
          ))}
        </p>
      </div>
      <button
        type="button"
        className={cn("chip min-h-11 shrink-0", going && "chip-active")}
        aria-pressed={going}
        disabled={busy}
        onClick={() => void toggle()}
        data-testid="contest-going"
      >
        {going ? "I'm in" : "Join"}
      </button>
    </li>
  );
}

export function Contests({
  contests,
  me,
  now,
  onChange,
}: {
  contests: Contest[];
  me: UserId;
  now: number;
  onChange: (id: string, going: UserId[]) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  async function toggle(contest: Contest, going: boolean) {
    const previous = contest.going;
    const next = going ? [...previous.filter((who) => who !== me), me] : previous.filter((who) => who !== me);
    onChange(contest.id, next);
    setError(null);
    try {
      await api.setContestPlan(contest.id, going);
    } catch (caught) {
      onChange(contest.id, previous);
      setError(`Couldn't save that: ${errorMessage(caught)}`);
    }
  }

  if (contests.length === 0) {
    return <p className="py-3 text-sm text-muted">No contests in the next two weeks. Rest those wrists.</p>;
  }
  return (
    <div className="space-y-2">
      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}
      <ul className="divide-y divide-line">
        {contests.map((contest) => (
          <ContestRow key={contest.id} contest={contest} me={me} now={now} onToggle={toggle} />
        ))}
      </ul>
    </div>
  );
}
