"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Ref } from "react";
import { motionTokens, springs } from "@/lib/client/motion";
import { MEMBERS, TEAM_COLOR } from "@/lib/client/theme";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { BrickWall } from "@/components/ui/BrickWall";
import { FlameIcon } from "@/components/icons";
import type { DsaMember } from "@/lib/types";
import { JUDGE_NAME, lastFetched, minutesAgo } from "./format";
import { RefreshIcon } from "./icons";

const SPIN = { repeat: Infinity, ease: "linear", duration: motionTokens.duration.slow * 1.5 } as const;

export function RefreshButton({ refreshing, locked, hasStatus, onRefresh }: {
  refreshing: boolean;
  locked: boolean;
  hasStatus: boolean;
  onRefresh: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <button type="button" className="btn-icon size-11 shrink-0" onClick={onRefresh} disabled={refreshing || locked}
      data-testid="dsa-refresh" aria-describedby={hasStatus ? "dsa-updated" : undefined}
      aria-label={refreshing ? "Checking the judges" : locked ? "Refreshed" : "Refresh from the judges"}>
      <motion.span className="inline-flex" animate={{ rotate: refreshing && !reduce ? 360 : 0 }}
        transition={refreshing && !reduce ? SPIN : springs.snappy}>
        <RefreshIcon size={20} />
      </motion.span>
    </button>
  );
}

/** Your bricks for today, with the partner as one line underneath. */
export function MyWall({ member, partner, wallRef, now }: {
  member: DsaMember;
  partner: DsaMember;
  wallRef: Ref<HTMLDivElement>;
  now: number;
}) {
  const theme = MEMBERS[member.userId];
  const mate = MEMBERS[partner.userId];
  const done = Math.min(member.solvedToday, member.target);
  const hasHandles = member.judges.length > 0;
  const fetched = lastFetched(member.judges);

  return (
    <section aria-label="Today" data-testid="my-dsa-wall" data-done={done} data-total={member.target} className="space-y-3">
      <div className="flex items-end justify-between gap-4">
        {member.solvedToday === 0 ? (
          <p className="font-display text-base font-semibold text-chalk" aria-live="polite">One problem to get started</p>
        ) : member.solvedToday >= member.target ? (
          <p className="font-display text-base font-semibold text-chalk" aria-live="polite">Target hit today</p>
        ) : <span aria-hidden="true" />}
        <p className="shrink-0 font-display text-4xl leading-none font-extrabold text-chalk tabular" aria-live="polite">
          <AnimatedNumber value={member.solvedToday} />
          <span className="text-xl text-faint">/{member.target}</span>
          {member.solvedToday > member.target ? <span className="text-sm font-semibold text-team"> · One extra!</span> : null}
        </p>
      </div>
      <div ref={wallRef}>
        <BrickWall done={done} total={member.target} color={done >= member.target ? TEAM_COLOR : theme.accent} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
        {member.streak > 0 ? <span className="inline-flex items-center gap-1.5">
          <FlameIcon size={14} className="text-samu-text" />
          {member.streak} day streak
        </span> : null}
        {member.streak > 0 ? <span aria-hidden="true">·</span> : null}
        <span className="inline-flex items-center gap-1.5 text-muted" data-testid="partner-dsa-wall"
          data-done={Math.min(partner.solvedToday, partner.target)} data-total={partner.target}>
          <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: mate.accent }} />
          {mate.nickname} {partner.solvedToday} of {partner.target}
        </span>
        {hasHandles ? (
          <span id="dsa-updated" className="ml-auto">{fetched ? minutesAgo(fetched, now) : "not synced yet"}</span>
        ) : null}
      </div>
    </section>
  );
}

export function SolvedToday({ member }: { member: DsaMember }) {
  return (
    <ul className="divide-y divide-line" aria-label="Solved today">
      {member.today.map((solve) => (
        <li key={`${solve.platform}:${solve.title}:${solve.solvedAt}`} className="flex min-h-11 items-center gap-3 py-2 text-sm">
          {solve.url ? (
            <a href={solve.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-chalk hover:underline">
              {solve.title}
            </a>
          ) : (
            <span className="min-w-0 flex-1 truncate text-chalk">{solve.title}</span>
          )}
          <span className="shrink-0 text-xs text-faint">{JUDGE_NAME[solve.platform]}</span>
          {solve.difficulty ? <span className="shrink-0 text-xs text-muted">{solve.difficulty}</span> : null}
        </li>
      ))}
    </ul>
  );
}
