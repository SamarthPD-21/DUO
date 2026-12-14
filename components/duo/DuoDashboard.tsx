"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import type { Dashboard, DayPlan, UserId } from "@/lib/types";
import { ErrorNote, Skeleton } from "@/components/ui";
import Heatmap from "./Heatmap";
import { CheerComposer } from "./CheerComposer";
import { DeadlineMiniList } from "./DeadlineMiniList";
import { DsaComparison } from "./DsaComparison";
import { MemberDay } from "./MemberDay";
import { TeamOverview } from "./TeamOverview";
import { TeamWall } from "./TeamWall";

const REFRESH_MS = 60_000;

/** Reloads while the tab is visible, and once more whenever it becomes visible again. */
function useVisibleRefresh(refresh: () => void) {
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);
}

export default function DuoDashboard() {
  const me = useMe();
  const [date, setDate] = useState(() => todayISO());
  const dashboard = useApi<Dashboard>(`dashboard:${date}`, () => api.getDashboard(date));
  const plans = useApi<Record<UserId, DayPlan>>(`day:${date}`, () => api.getDay(date));

  const reloadDashboard = dashboard.reload;
  const reloadPlans = plans.reload;
  const refresh = useCallback(() => {
    // Left open past midnight, the page moves on to the new day instead of polling yesterday.
    const today = todayISO();
    if (today !== date) {
      setDate(today);
      return;
    }
    reloadDashboard();
    reloadPlans();
  }, [date, reloadDashboard, reloadPlans]);
  useVisibleRefresh(refresh);

  const data = dashboard.data;

  if (dashboard.error && !data) {
    return <ErrorNote message={dashboard.error} onRetry={dashboard.reload} />;
  }

  if (!data) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <p className="sr-only">Loading team stats</p>
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const progress = (id: UserId) => {
    const today = data.members[id].today;
    const dsaTotal = Math.max(0, today.dsaTarget);
    const dsaDone = Math.min(Math.max(0, today.dsaSolved), dsaTotal);
    return {
      done: today.tasksDone + today.goalsDone + dsaDone,
      total: today.tasksTotal + today.goalsTotal + dsaTotal,
    };
  };

  return (
    <div className="space-y-12">
      <TeamWall progress={{ samu: progress("samu"), sansu: progress("sansu") }} />

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <MemberDay member={data.members.samu} plan={plans.data?.samu ?? null} />
        <MemberDay member={data.members.sansu} plan={plans.data?.sansu ?? null} />
      </div>

      <DsaComparison date={date} />

      <TeamOverview team={data.team} />

      <section aria-labelledby="heatmap-heading">
        <h2 id="heatmap-heading" className="font-display text-lg font-semibold">The last 12 weeks</h2>
        <p className="mb-4 text-sm text-muted">Each square is a day, split between the two of you.</p>
        <Heatmap days={data.team.heatmap} />
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-12 lg:grid-cols-12">
        <div className="min-w-0 space-y-12 lg:col-span-7">
          <CheerComposer partnerName={me.partner.nickname} />
          <figure>
            <blockquote
              className="font-display text-2xl leading-snug font-semibold text-chalk sm:text-3xl"
              style={{ fontVariationSettings: '"wdth" 90' }}
            >
              {data.quote.text}
            </blockquote>
            <figcaption className="mt-3 text-sm text-faint">{data.quote.author}</figcaption>
          </figure>
        </div>
        <div className="min-w-0 lg:col-span-5">
          <DeadlineMiniList deadlines={data.deadlines} />
        </div>
      </div>
    </div>
  );
}
