"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Ref } from "react";
import { motionTokens, springs } from "@/lib/client/motion";
import { cn, MEMBERS } from "@/lib/client/theme";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { BrickWall } from "@/components/ui/BrickWall";
import { FlameIcon } from "@/components/icons";
import type { DsaMember } from "@/lib/types";
import { JUDGE_NAME, lastFetched, minutesAgo } from "./format";
import { RefreshIcon } from "./icons";

const SPIN = { repeat: Infinity, ease: "linear", duration: motionTokens.duration.slow * 1.5 } as const;

function statusLine(member: DsaMember): string {
  const left = member.target - member.solvedToday;
  if (member.solvedToday === 0) return `0 of ${member.target}. The first one breaks the ice.`;
  if (left < 0) return `${member.solvedToday} solved, ${-left} past the target.`;
  if (left === 0) return "Target hit. Wall complete.";
  return `${member.solvedToday} of ${member.target} solved, ${left} to go`;
}

export function MyWall({
  member,
  wallRef,
  now,
  refreshing,
  locked,
  onRefresh,
}: {
  member: DsaMember;
  wallRef: Ref<HTMLDivElement>;
  now: number;
  refreshing: boolean;
  locked: boolean;
  onRefresh: () => void;
}) {
  const reduce = useReducedMotion();
  const theme = MEMBERS[member.userId];
  const done = Math.min(member.solvedToday, member.target);
  const fetched = lastFetched(member.judges);

  return (
    <div data-testid="my-dsa-wall" data-done={done} data-total={member.target} className="space-y-3">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted" aria-live="polite">{statusLine(member)}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-faint">
            <FlameIcon size={14} className="text-samu-text" />
            {member.streak} day streak · {member.weekSolved} this week
          </p>
        </div>
        <p className="shrink-0 font-display text-5xl leading-none font-extrabold text-chalk tabular">
          <AnimatedNumber value={member.solvedToday} />
          <span className="text-2xl text-faint">/{member.target}</span>
        </p>
      </div>

      <div ref={wallRef}>
        <BrickWall done={done} total={member.target} color={theme.accent} />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          className="btn-ghost min-h-11"
          onClick={onRefresh}
          disabled={refreshing || locked}
          data-testid="dsa-refresh"
          aria-describedby="dsa-updated"
        >
          <motion.span
            className="inline-flex"
            animate={{ rotate: refreshing && !reduce ? 360 : 0 }}
            transition={refreshing && !reduce ? SPIN : springs.snappy}
          >
            <RefreshIcon size={16} />
          </motion.span>
          {refreshing ? "Checking the judges" : locked ? "Refreshed" : "Refresh"}
        </button>
        <span id="dsa-updated" className="text-xs text-faint">
          {fetched ? minutesAgo(fetched, now) : "Not synced yet"}
        </span>
      </div>

      {member.today.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line" aria-label="Solved today">
          {member.today.map((solve) => (
            <li key={`${solve.platform}:${solve.title}:${solve.solvedAt}`} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-20 shrink-0 text-xs text-faint">{JUDGE_NAME[solve.platform]}</span>
              {solve.url ? (
                <a href={solve.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-chalk hover:underline">
                  {solve.title}
                </a>
              ) : (
                <span className="min-w-0 flex-1 truncate text-chalk">{solve.title}</span>
              )}
              {solve.difficulty ? <span className="shrink-0 text-xs text-muted">{solve.difficulty}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function PartnerWall({ member, className }: { member: DsaMember; className?: string }) {
  const theme = MEMBERS[member.userId];
  const done = Math.min(member.solvedToday, member.target);
  return (
    <div className={cn("rounded-2xl border border-line px-4 py-3", className)} data-testid="partner-dsa-wall"
      data-done={done} data-total={member.target}>
      <div className="mb-2 flex flex-wrap items-center gap-x-2 text-sm">
        <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: theme.accent }} />
        <span className="font-medium text-chalk">{theme.nickname}</span>
        <span className="text-muted">{member.solvedToday} of {member.target} today</span>
        <span className="ml-auto text-xs text-faint">{member.streak} day streak</span>
      </div>
      <BrickWall done={done} total={member.target} color={theme.accent} size="sm" />
    </div>
  );
}
