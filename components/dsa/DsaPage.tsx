"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useMe } from "@/lib/client/hooks/useMe";
import { MEMBERS } from "@/lib/client/theme";
import { ErrorNote, Skeleton } from "@/components/ui";
import { ChevronRightIcon, PlusIcon } from "@/components/icons";
import { useToast } from "@/components/providers/ToastProvider";
import type { DsaOverview, Judge, ProblemEntry, UserId } from "@/lib/types";
import { Contests } from "./Contests";
import { JudgeCards } from "./JudgeCards";
import { LogProblemSheet } from "./LogProblemSheet";
import { ProblemLog, RevisionQueue, TopicCoverage } from "./Problems";
import { SettingsSheet } from "./SettingsSheet";
import { JUDGE_NAME, JUDGES } from "./format";
import { MyWall, RefreshButton, SolvedToday } from "./TodayWalls";
import { CodeIcon, SettingsIcon } from "./icons";
import { useDsaRefresh } from "./useDsaRefresh";
import { useNow } from "./useNow";

const PROBLEM_LIST: Record<Judge, string> = {
  leetcode: "https://leetcode.com/problemset/",
  codeforces: "https://codeforces.com/problemset",
  codechef: "https://www.codechef.com/practice",
};

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-chalk">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line pt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-display text-base font-semibold text-chalk">
        {title}
        <ChevronRightIcon size={16} aria-hidden="true" className="text-faint transition-transform group-open:rotate-90" />
      </summary>
      <div className="pb-2">{children}</div>
    </details>
  );
}

function NoHandles({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line-strong px-4 py-4">
      <CodeIcon size={22} className="shrink-0 text-team" />
      <p className="min-w-0 flex-1 text-sm text-soft">Add your LeetCode, Codeforces or CodeChef handle</p>
      <button type="button" className="btn-primary shrink-0" onClick={onOpen} data-testid="add-handles">Add</button>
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
  const [solvePlatform, setSolvePlatform] = useState<Judge>("leetcode");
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
  const connectedJudges = data?.me.judges.map((judge) => judge.platform) ?? [];
  const selectedJudge = connectedJudges.includes(solvePlatform) ? solvePlatform : connectedJudges[0];
  const openSettings = () => setSheet("settings");
  return (
    <div className="min-w-0 space-y-6">
      <header className="flex items-center gap-2">
        <h1 className="flex-1 font-display text-3xl font-bold">DSA</h1>
        {data ? <RefreshButton refreshing={refresher.busy} locked={refresher.locked}
          hasStatus={data.me.judges.length > 0} onRefresh={() => void refresher.refresh()} /> : null}
        <button type="button" className="btn-icon size-11 shrink-0" aria-label="Handles and daily target"
          disabled={!data} onClick={openSettings} data-testid="dsa-settings">
          <SettingsIcon size={20} />
        </button>
      </header>

      {dsa.error && !data ? <ErrorNote message={`Couldn't load DSA: ${dsa.error}`} onRetry={dsa.reload} /> : null}
      {!data && !dsa.error ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : null}

      {data ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0 space-y-6">
            {refresher.error ? <ErrorNote message={refresher.error} onDismiss={refresher.clearError} /> : null}
            <MyWall member={data.me} partner={data.partner} wallRef={wallRef} now={now} />
            {data.me.judges.length === 0 ? <NoHandles onOpen={openSettings} /> : null}
            {selectedJudge ? (
              <div className="flex flex-wrap items-center gap-2">
                {connectedJudges.length > 1 ? (
                  <label className="sr-only" htmlFor="solve-platform">Choose platform</label>
                ) : null}
                {connectedJudges.length > 1 ? (
                  <select
                    id="solve-platform"
                    className="field min-h-11 w-auto"
                    value={selectedJudge}
                    onChange={(event) => {
                      const platform = JUDGES.find((judge) => judge === event.currentTarget.value);
                      if (platform) setSolvePlatform(platform);
                    }}
                  >
                    {JUDGES.filter((judge) => connectedJudges.includes(judge)).map((judge) => (
                      <option key={judge} value={judge}>{JUDGE_NAME[judge]}</option>
                    ))}
                  </select>
                ) : null}
                <a
                  className="btn-primary min-h-11"
                  href={PROBLEM_LIST[selectedJudge]}
                  target="_blank"
                  rel="noopener"
                >
                  Solve a problem ↗
                </a>
              </div>
            ) : null}

            {/* The Log button must stay reachable even before the first solve of the day. */}
            <Section title="Solved today" action={(
              <button type="button" className="btn-ghost min-h-11" onClick={() => setSheet("log")} data-testid="problem-log-add">
                <PlusIcon size={16} /> Log
              </button>
            )}>
              {data.me.today.length > 0 ? <SolvedToday member={data.me} /> : null}
            </Section>

            {due.error ? <ErrorNote message={due.error} onRetry={due.reload} /> : null}
            {due.data?.length ? (
              <Section title={`To revise (${due.data.length})`}>
                <RevisionQueue due={due.data} onRevised={revised} />
              </Section>
            ) : null}
          </div>

          <div className="min-w-0 space-y-6">
            {data.contests.length > 0 ? (
              <Section title="Upcoming contests">
                <Contests contests={data.contests} me={me.id} now={now} onChange={setGoing} />
              </Section>
            ) : null}

            {data.me.judges.length > 0 ? (
              <Section title="Ratings" action={(
                <button type="button" className="chip min-h-11" onClick={openSettings} data-testid="edit-handles">
                  Edit handles
                </button>
              )}>
                <JudgeCards member={data.me} onAdd={openSettings} />
              </Section>
            ) : null}

            {data.partner.judges.length > 0 ? (
              <Fold title={`${MEMBERS[data.partner.userId].nickname}'s ratings`}>
                <JudgeCards member={data.partner} />
              </Fold>
            ) : null}

            {problems.error ? <ErrorNote message={problems.error} onRetry={problems.reload} /> : null}
            {problems.data?.length ? (
              <Section title="Logged">
                <ProblemLog problems={problems.data} />
              </Section>
            ) : null}

            {problems.data?.some((problem) => problem.topics.length > 0) ? (
              <Fold title="Topics">
                <TopicCoverage problems={problems.data} color={own.accent} />
              </Fold>
            ) : null}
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
