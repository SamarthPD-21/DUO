"use client";

import type { Practice, JudgeStats } from "@/shared/types";
import { platformName } from "./SolvePicker";
import { formatZoneDateTime } from "./practiceFormat";
import { AlertIcon } from "./PracticeSummary";

/** “label value” pairs for the values a judge actually reported; nulls are left out. */
function facts(pairs: [string, number | string | null][]): string {
  return pairs
    .filter(([, v]) => v !== null && v !== "")
    .map(([k, v]) => `${k} ${v}`)
    .join(" · ");
}

function SyncLine({ judge, timeZone }: { judge: JudgeStats; timeZone: string }) {
  if (judge.ok === false) {
    const since = judge.lastGoodAt ? formatZoneDateTime(judge.lastGoodAt, timeZone) : null;
    return (
      <p className="mt-1 flex gap-2 text-[0.875rem] leading-5 text-ink">
        <AlertIcon />
        <span>
          Last sync failed ({judge.error ?? "unknown"}).{" "}
          {since ? `Showing cached results from ${since}.` : "No results yet."}
        </span>
      </p>
    );
  }
  if (judge.ok === true) return <p className="meta mt-1">Sync ok</p>;
  return <p className="meta mt-1">Not synced yet</p>;
}

function JudgeRow({ judge, timeZone }: { judge: JudgeStats; timeZone: string }) {
  const headline = facts([
    ["Solved", judge.solved],
    ["Your rating", judge.rating],
  ]);
  const more = [
    facts([
      ["Peak rating", judge.maxRating],
      ["Rank", judge.rankLabel],
      ["Contests", judge.contests],
    ]),
    facts([
      ["Easy", judge.easy],
      ["Medium", judge.medium],
      ["Hard", judge.hard],
    ]),
  ].filter(Boolean);
  return (
    <details>
      <summary className="min-h-[44px] cursor-pointer list-none py-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[1rem] font-semibold text-ink">{platformName(judge.platform)}</p>
          <p className="meta break-all">{judge.handle}</p>
        </div>
        {headline ? <p className="mt-1 text-[0.875rem] text-graphite tabular-nums">{headline}</p> : null}
        <SyncLine judge={judge} timeZone={timeZone} />
      </summary>
      <div className="mt-2 space-y-1">
        {more.map((line) => (
          <p key={line} className="meta">
            {line}
          </p>
        ))}
        {judge.platform === "codeforces" ? (
          <p className="meta">Observed distinct problems from latest 200 submissions.</p>
        ) : null}
        <p className="meta">
          Last successful sync:{" "}
          {judge.lastGoodAt ? formatZoneDateTime(judge.lastGoodAt, timeZone) : "not yet"}
        </p>
        {judge.fetchedAt && judge.fetchedAt !== judge.lastGoodAt ? (
          <p className="meta">Last attempt: {formatZoneDateTime(judge.fetchedAt, timeZone)}</p>
        ) : null}
      </div>
    </details>
  );
}

function feedStatus(f: Practice["feeds"][number], timeZone: string) {
  if (f.error) return `last issue (${f.error})`;
  if (f.goodAt) return `updated ${formatZoneDateTime(f.goodAt, timeZone)}`;
  return "not synced yet";
}

/** Connected judges, their sync state and the contest feeds, with settings and refresh actions. */
export function JudgeStatus({
  judges,
  feeds,
  timeZone,
  syncing,
  onSettings,
  onSync,
}: {
  judges: JudgeStats[];
  feeds: Practice["feeds"];
  timeZone: string;
  syncing: boolean;
  onSettings: () => void;
  onSync: () => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">Judges</h2>
        <div className="flex items-center gap-4">
          <button type="button" className="btn-link" onClick={onSettings}>
            Handles and target
          </button>
          <button type="button" className="btn-link" disabled={syncing} onClick={onSync}>
            {syncing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>
      {judges.length === 0 ? (
        <p className="meta">No handles connected.</p>
      ) : (
        <ul className="space-y-3">
          {judges.map((j) => (
            <li key={j.platform}>
              <JudgeRow judge={j} timeZone={timeZone} />
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary className="meta flex min-h-[44px] cursor-pointer list-none items-center font-semibold">
          Contest feed times
        </summary>
        <div className="space-y-1">
          {feeds.map((f) => (
            <p key={f.platform} className="meta">
              {platformName(f.platform)}: {feedStatus(f, timeZone)}
            </p>
          ))}
        </div>
      </details>
    </section>
  );
}
