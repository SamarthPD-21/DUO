"use client";

import Link from "next/link";
import { api } from "@/lib/client/api";
import { useApi } from "@/lib/client/hooks/useApi";
import { MEMBERS } from "@/lib/client/theme";
import type { DsaMember, DsaOverview } from "@/lib/types";
import { ChevronRightIcon, FlameIcon } from "@/components/icons";
import { ErrorNote, Skeleton } from "@/components/ui";
import { BrickWall } from "@/components/ui/BrickWall";

function MemberRow({ member }: { member: DsaMember }) {
  const person = MEMBERS[member.userId];
  const done = Math.min(member.solvedToday, member.target);
  return (
    <div
      className="grid grid-cols-[4.5rem_1fr] items-center gap-3"
      data-testid="duo-dsa-member"
      data-user={member.userId}
      data-done={done}
      data-total={member.target}
    >
      <span className="flex items-center gap-2 text-sm font-medium text-chalk">
        <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: person.accent }} />
        {person.nickname}
      </span>
      <div className="min-w-0">
        <BrickWall done={done} total={member.target} color={person.accent} />
        <p className="tabular mt-1 text-xs text-faint">
          {member.solvedToday} of {member.target} today, {member.weekSolved} this week
        </p>
      </div>
    </div>
  );
}

/** Both people's DSA day side by side, with the team's problem streak. */
export function DsaComparison({ date }: { date: string }) {
  const dsa = useApi<DsaOverview>(`dsa:${date}`, () => api.getDsa(date));
  const data = dsa.data;

  return (
    <section aria-labelledby="duo-dsa-heading" data-testid="duo-dsa">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 id="duo-dsa-heading" className="font-display text-lg font-semibold">Problems today</h2>
          <p className="text-sm text-muted">Each brick is one problem towards the daily target.</p>
        </div>
        <Link
          href="/dsa"
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg text-sm text-muted transition-colors duration-150 hover:text-chalk"
        >
          Open DSA
          <ChevronRightIcon size={14} />
        </Link>
      </div>

      {dsa.error && !data ? <ErrorNote message={dsa.error} onRetry={dsa.reload} /> : null}
      {!data && !dsa.error ? <Skeleton className="h-24 w-full rounded-2xl" /> : null}

      {data ? (
        <>
          <div className="space-y-3">
            {[data.me, data.partner]
              .sort((a, b) => (a.userId === "samu" ? -1 : b.userId === "samu" ? 1 : 0))
              .map((member) => <MemberRow key={member.userId} member={member} />)}
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 sm:grid-cols-3">
            <div>
              <dt className="flex items-center gap-1 text-xs text-faint"><FlameIcon size={12} /> DSA streak</dt>
              <dd className="tabular font-display text-2xl font-bold text-chalk" data-testid="duo-dsa-streak">
                {data.team.streak}{" "}
                <span className="text-sm font-normal text-faint">{data.team.streak === 1 ? "day" : "days"}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-faint">Solved this week</dt>
              <dd className="tabular font-display text-2xl font-bold text-chalk">{data.team.weekSolved}</dd>
            </div>
            <div>
              <dt className="text-xs text-faint">All time</dt>
              <dd className="tabular font-display text-2xl font-bold text-chalk">{data.team.allTimeSolved}</dd>
            </div>
          </dl>
        </>
      ) : null}
    </section>
  );
}
