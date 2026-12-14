"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import { MEMBERS } from "@/lib/client/theme";
import { ErrorNote, Skeleton } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import { useToast } from "@/components/providers/ToastProvider";
import type { DsaOverview, ProblemEntry, UserId } from "@/lib/types";
import { Contests } from "./Contests";
import { JudgeCards, SolveStrip } from "./JudgeCards";
import { LogProblemSheet } from "./LogProblemSheet";
import { ProblemLog, RevisionQueue, TopicCoverage } from "./Problems";
import { SettingsSheet } from "./SettingsSheet";
import { MyWall, PartnerWall } from "./TodayWalls";
import { CodeIcon, SettingsIcon } from "./icons";
import { useDsaRefresh } from "./useDsaRefresh";
import { useNow } from "./useNow";

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-chalk">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function NoHandles({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-dashed border-line-strong px-4 py-5">
      <CodeIcon size={22} className="mt-0.5 shrink-0 text-team" />
      <div className="space-y-3">
        <p className="text-sm text-soft">
          Add your LeetCode, Codeforces or CodeChef handle and the wall fills itself every time you get an accept.
        </p>
        <button type="button" className="btn-primary" onClick={onOpen}>Add handles</button>
      </div>
    </div>
  );
}

export default function DsaPage() {
  const me = useMe();
  const own = MEMBERS[me.id];
  const now = useNow(60_000);
  const { showToast } = useToast();
  const dsa = useApi<DsaOverview>("dsa", () => api.getDsa());
  const problems = useApi<ProblemEntry[]>("problems", () => api.listProblems());
  const due = useApi<ProblemEntry[]>("problems-due", () => api.listProblems({ due: true }));
  const wallRef = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<"settings" | "log" | null>(null);
  const setDsa = dsa.setData;
  const replaceDsa = useCallback((next: DsaOverview) => setDsa(next), [setDsa]);
  const refresher = useDsaRefresh(dsa.data, replaceDsa, wallRef);

  function setGoing(id: string, going: UserId[]) {
    setDsa((previous) => previous && {
      ...previous,
      contests: previous.contests.map((contest) => (contest.id === id ? { ...contest, going } : contest)),
    });
  }

  function revised(updated: ProblemEntry) {
    const today = todayISO();
    due.setData((list) => list && list.filter((p) => p.id !== updated.id || (updated.revisitOn !== null && updated.revisitOn <= today)));
    problems.setData((list) => list && list.map((p) => (p.id === updated.id ? updated : p)));
    setDsa((previous) => previous && { ...previous, me: { ...previous.me, dueRevisions: Math.max(0, previous.me.dueRevisions - 1) } });
  }

  function created(entry: ProblemEntry) {
    setSheet(null);
    problems.setData((list) => [entry, ...(list ?? [])]);
    due.reload();
    dsa.reload();
    showToast(`Logged "${entry.title}". It comes back in 3 days.`, { tone: "status" });
  }

  const data = dsa.data;
  return (
    <div className="min-w-0 space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">DSA arena</h1>
          <p className="mt-1.5 text-sm text-muted">
            {data
              ? `Team streak ${data.team.streak} days · ${data.team.weekSolved} solved together this week`
              : "Samu and Sansu against the world."}
          </p>
        </div>
        <button type="button" className="btn-icon size-11 shrink-0" aria-label="Handles and daily target"
          disabled={!data} onClick={() => setSheet("settings")} data-testid="dsa-settings">
          <SettingsIcon size={20} />
        </button>
      </header>

      {dsa.error && !data ? <ErrorNote message={`Couldn't load your arena: ${dsa.error}`} onRetry={dsa.reload} /> : null}
      {!data && !dsa.error ? (
        <div className="space-y-3">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : null}

      {data ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0 space-y-6">
            <section aria-label="Today" className="space-y-4">
              {refresher.error ? <ErrorNote message={refresher.error} onDismiss={refresher.clearError} /> : null}
              <MyWall member={data.me} wallRef={wallRef} now={now} refreshing={refresher.busy}
                locked={refresher.locked} onRefresh={() => void refresher.refresh()} />
              <PartnerWall member={data.partner} />
            </section>

            {data.me.judges.length === 0 ? <NoHandles onOpen={() => setSheet("settings")} /> : (
              <Section title="Your judges"><JudgeCards member={data.me} /></Section>
            )}

            <Section title="Last 30 days">
              <div className="space-y-3">
                <SolveStrip member={data.me} color={own.accent} />
                <SolveStrip member={data.partner} color={MEMBERS[data.partner.userId].accent} />
                <p className="text-xs text-faint">
                  Top row you, bottom row {MEMBERS[data.partner.userId].nickname}. {data.team.allTimeSolved} solved together so far.
                </p>
              </div>
            </Section>

            {data.partner.judges.length > 0 ? (
              <Section title={`${MEMBERS[data.partner.userId].nickname}'s judges`}>
                <JudgeCards member={data.partner} />
              </Section>
            ) : null}
          </div>

          <div className="min-w-0 space-y-6">
            <Section title="Contests">
              <Contests contests={data.contests} me={me.id} now={now} onChange={setGoing} />
            </Section>

            <Section title={`Revision${due.data?.length ? ` · ${due.data.length} due` : ""}`}>
              {due.error ? <ErrorNote message={due.error} onRetry={due.reload} /> : null}
              {due.data ? <RevisionQueue due={due.data} onRevised={revised} /> : <Skeleton className="h-14 rounded-xl" />}
            </Section>

            <Section
              title="Problem log"
              action={(
                <button type="button" className="btn-ghost min-h-11" onClick={() => setSheet("log")} data-testid="problem-log-add">
                  <PlusIcon size={16} /> Log
                </button>
              )}
            >
              {problems.error ? <ErrorNote message={problems.error} onRetry={problems.reload} /> : null}
              {problems.data ? <ProblemLog problems={problems.data} /> : <Skeleton className="h-14 rounded-xl" />}
            </Section>

            <Section title="Topic coverage">
              <TopicCoverage problems={problems.data ?? []} color={own.accent} />
            </Section>
          </div>
        </div>
      ) : null}

      {data ? (
        <SettingsSheet open={sheet === "settings"} member={data.me} onClose={() => setSheet(null)}
          onSaved={() => { setSheet(null); dsa.reload(); showToast("Saved. Pulling your numbers.", { tone: "status" }); }} />
      ) : null}
      <LogProblemSheet open={sheet === "log"} onClose={() => setSheet(null)} onCreated={created} />
    </div>
  );
}
