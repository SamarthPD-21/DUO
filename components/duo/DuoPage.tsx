"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import type { Dashboard } from "@/lib/types";
import { UsersIcon } from "@/components/icons";
import {
  ErrorNote,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";
import Heatmap from "./Heatmap";
import { CheerComposer } from "./CheerComposer";
import { DeadlineMiniList } from "./DeadlineMiniList";
import { MemberCard } from "./MemberCard";
import { TeamOverview } from "./TeamOverview";

export default function DuoPage() {
  const me = useMe();
  const [date] = useState(() => todayISO());
  const dashboard = useApi<Dashboard>(`dashboard:${date}`, () =>
    api.getDashboard(date),
  );

  const partnerName = me.partner.nickname;
  const data = dashboard.data;

  return (
    <div className="animate-fade-up min-w-0 space-y-6">
      <header className="min-w-0">
        <p className="eyebrow">Samu + Sansu</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="text-gradient">US</span> vs{" "}
          <span className="text-white">THE WORLD</span>
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-muted">
          One team. One score. Zero rivalry. Everything you both do lands on the
          same bar.
        </p>
      </header>

      {dashboard.error && !data ? (
        <ErrorNote message={dashboard.error} onRetry={dashboard.reload} />
      ) : !data ? (
        <div className="space-y-6" aria-busy="true" aria-live="polite">
          <p className="sr-only">Loading team stats…</p>
          <Skeleton className="h-56 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Skeleton className="h-80 w-full rounded-2xl" />
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          <TeamOverview team={data.team} />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <MemberCard member={data.members.samu} />
            <MemberCard member={data.members.sansu} />
          </div>

          <SectionCard>
            <SectionHeader
              icon={<UsersIcon size={17} />}
              title="12 weeks of showing up"
              hint="Twelve columns, seven days each. Two halves: Samu and Sansu."
            />
            <Heatmap days={data.team.heatmap} />
          </SectionCard>

          <div className="grid grid-cols-1 min-w-0 gap-6 lg:grid-cols-12">
            <div className="min-w-0 space-y-6 lg:col-span-7">
              <CheerComposer partnerName={partnerName} />

              <SectionCard>
                <SectionHeader
                  icon={<span aria-hidden="true">💬</span>}
                  title="Daily fuel"
                  hint="Rotating, because motivation has a short memory."
                />
                <blockquote className="relative rounded-2xl border border-white/[0.07] bg-gradient-to-br from-violet-500/[0.08] via-transparent to-rose-500/[0.06] p-5">
                  <span
                    className="absolute -top-3 left-4 font-display text-5xl text-violet-400/40"
                    aria-hidden="true"
                  >
                    “
                  </span>
                  <p className="relative font-display text-lg font-medium leading-relaxed text-white sm:text-xl">
                    {data.quote.text}
                  </p>
                  <footer className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-faint">
                    — {data.quote.author}
                  </footer>
                </blockquote>
              </SectionCard>
            </div>

            <div className="min-w-0 space-y-6 lg:col-span-5">
              <DeadlineMiniList deadlines={data.deadlines} />

              <SectionCard className="bg-gradient-to-br from-amber-500/[0.07] via-transparent to-violet-500/[0.08]">
                <p className="eyebrow">The only scoreboard</p>
                <p className="mt-2 font-display text-2xl font-bold leading-snug text-white">
                  Samu <span className="text-gradient">+</span> Sansu
                  <br />
                  <span className="text-gradient">vs The World.</span>
                </p>
                <p className="mt-2 text-sm text-muted">
                  Nobody here is behind. You are both ahead of where you were last
                  week — and that is the entire game.
                </p>
              </SectionCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
