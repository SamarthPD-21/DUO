"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import type { Cheer, Dashboard } from "@/lib/types";
import { CheerList } from "@/components/shell/CheerList";
import { ErrorNote, Skeleton } from "@/components/ui";
import Heatmap from "./Heatmap";
import { CheerComposer } from "./CheerComposer";
import { TeamOverview } from "./TeamOverview";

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
  const cheers = useApi<Cheer[]>("cheers", () => api.getCheers());

  const reloadDashboard = dashboard.reload;
  const reloadCheers = cheers.reload;
  const refresh = useCallback(() => {
    // Left open past midnight, the page moves on to the new day instead of polling yesterday.
    const today = todayISO();
    if (today !== date) {
      setDate(today);
      return;
    }
    reloadDashboard();
    reloadCheers();
  }, [date, reloadDashboard, reloadCheers]);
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
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-2">
        <CheerComposer partnerName={me.partner.nickname} />
        <section aria-labelledby="cheer-history-heading" className="min-w-0">
          <h2 id="cheer-history-heading" className="mb-2 font-display text-lg font-semibold">Cheers</h2>
          <div className="border-y border-line">
            {cheers.error && !cheers.data ? (
              <ErrorNote message={cheers.error} onRetry={cheers.reload} />
            ) : (
              <CheerList cheers={cheers.data ?? []} />
            )}
          </div>
        </section>
      </div>

      <TeamOverview team={data.team} />

      <section aria-labelledby="heatmap-heading">
        <details className="group">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-display text-lg font-semibold text-chalk">
            <span id="heatmap-heading">Activity history</span>
            <span aria-hidden="true" className="text-sm text-muted group-open:rotate-90">›</span>
          </summary>
          <div className="mt-3">
            <Heatmap days={data.team.heatmap} />
          </div>
        </details>
      </section>
    </div>
  );
}
