"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { errorMessage } from "@/lib/client/hooks/useApi";
import { haptic } from "@/lib/client/motion";
import { cn, MEMBERS } from "@/lib/client/theme";
import { ErrorNote } from "@/components/ui";
import { ExternalLinkIcon } from "@/components/icons";
import type { Contest, UserId } from "@/lib/types";
import { countdown, formatContestDateTime, formatDuration, JUDGE_NAME } from "./format";

const SHOWN = 2;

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
          className="inline-flex max-w-full items-start gap-1.5 font-medium text-[15px] leading-5 text-chalk hover:underline">
          <span className="line-clamp-2">{contest.name}</span>
          <ExternalLinkIcon className="mt-0.5 shrink-0 text-faint" />
          <span className="sr-only"> (opens {JUDGE_NAME[contest.platform]})</span>
        </a>
        <p className="mt-0.5 text-[13px] text-muted">
          {JUDGE_NAME[contest.platform]} · {formatContestDateTime(contest.startsAt)} · {formatDuration(contest.durationS)}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px]">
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
        {"I'm in"}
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
  const [all, setAll] = useState(false);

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

  return (
    <div className="space-y-2">
      {error ? <ErrorNote message={error} onDismiss={() => setError(null)} /> : null}
      <ul className="divide-y divide-line">
        {(all ? contests : contests.slice(0, SHOWN)).map((contest) => (
          <ContestRow key={contest.id} contest={contest} me={me} now={now} onToggle={toggle} />
        ))}
      </ul>
      {contests.length > SHOWN ? (
        <button type="button" className="btn-ghost min-h-11" aria-expanded={all} onClick={() => setAll((open) => !open)}>
          {all ? "Fewer contests" : `All contests (${contests.length})`}
        </button>
      ) : null}
    </div>
  );
}
