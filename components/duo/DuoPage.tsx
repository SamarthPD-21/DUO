"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { formatMinutes, todayISO } from "@/lib/client/date";
import { errorMessage, useApi } from "@/lib/client/hooks";
import {
  MEMBERS,
  TEAM_COLOR,
  cn,
  hexToRgba,
  initials,
} from "@/lib/client/theme";
import type { Dashboard, Deadline, Me, MemberStats } from "@/lib/types";
import {
  CalendarIcon,
  CheckIcon,
  FlameIcon,
  SendIcon,
  SparklesIcon,
  UsersIcon,
} from "@/components/icons";
import {
  ErrorNote,
  ProgressBar,
  Ring,
  SectionCard,
  SectionHeader,
  Skeleton,
} from "@/components/ui";
import Heatmap from "@/components/duo/Heatmap";

const QUICK_CHEERS = [
  "Proud of you 💪",
  "One more pomodoro?",
  "We're doing this together ❤️",
  "Saw your progress. Let's gooo 🚀",
  "Rest is part of the plan too 🌙",
];

function whoTone(who: Deadline["who"]): { label: string; color: string } {
  if (who === "both") return { label: "Both", color: TEAM_COLOR };
  return { label: MEMBERS[who].nickname, color: MEMBERS[who].accent };
}

function MemberCard({ member }: { member: MemberStats }) {
  const profile = MEMBERS[member.id];
  const accent = profile.accent;
  const maxTrack = Math.max(
    1,
    ...member.tracks.map((track) => track.weekMinutes),
  );
  const todayPercent =
    member.today.tasksTotal > 0
      ? (member.today.tasksDone / member.today.tasksTotal) * 100
      : 0;

  return (
    <article
      className="glass relative overflow-hidden p-5 sm:p-6"
      style={{ borderColor: hexToRgba(accent, 0.24) }}
    >
      <div
        className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full blur-3xl"
        style={{ backgroundColor: profile.soft }}
        aria-hidden="true"
      />

      <div className="relative flex items-center gap-3">
        <span
          className="grid size-12 shrink-0 place-items-center rounded-2xl font-display text-base font-bold text-ink-950"
          style={{
            background: `linear-gradient(140deg, ${accent}, ${hexToRgba(accent, 0.6)})`,
            boxShadow: `0 14px 34px -16px ${profile.glow}`,
          }}
          aria-hidden="true"
        >
          {initials(profile.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold text-white">
            {profile.nickname}
          </p>
          <p className="truncate text-xs text-muted">{member.name}</p>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.68rem] font-semibold"
          style={{
            borderColor: hexToRgba(accent, 0.28),
            backgroundColor: hexToRgba(accent, 0.1),
            color: accent,
          }}
        >
          <FlameIcon size={12} />
          {member.streak}d
        </span>
      </div>

      <p className="relative mt-4 text-sm text-soft">
        <span className="font-semibold text-white">{member.nickname}</span> brought{" "}
        <span className="font-semibold" style={{ color: accent }}>
          {member.today.tasksDone}
        </span>{" "}
        {member.today.tasksDone === 1 ? "win" : "wins"} today.
      </p>

      <div className="relative mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2">
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-white/35">
            Tasks
          </p>
          <p className="font-display text-base font-bold tabular-nums text-white">
            {member.today.tasksDone}
            <span className="text-xs font-medium text-white/35">
              /{member.today.tasksTotal}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2">
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-white/35">
            Focus
          </p>
          <p className="font-display text-base font-bold tabular-nums text-white">
            {formatMinutes(member.today.focusMinutes)}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2">
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-white/35">
            Check-in
          </p>
          <p className="flex items-center gap-1 font-display text-base font-bold text-white">
            {member.today.checkedIn ? (
              <>
                <CheckIcon size={14} />
                Yes
              </>
            ) : (
              "—"
            )}
          </p>
        </div>
      </div>

      <ProgressBar
        className="relative mt-3"
        value={todayPercent}
        tone={member.id}
        size="sm"
        label="Today"
      />

      <div className="relative mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2">
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-white/35">
            Week focus
          </p>
          <p className="font-display text-lg font-bold tabular-nums text-white">
            {formatMinutes(member.weekFocusMinutes)}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2">
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-white/35">
            Week tasks
          </p>
          <p className="font-display text-lg font-bold tabular-nums text-white">
            {member.weekTasksDone}
          </p>
        </div>
      </div>

      <div className="relative mt-5">
        <p className="eyebrow">Tracks this week</p>
        <div className="mt-2 space-y-2">
          {member.tracks.length === 0 ? (
            <p className="text-xs text-white/30">No tracks yet.</p>
          ) : (
            member.tracks.map((track) => (
              <div key={track.id}>
                <div className="mb-1 flex items-center justify-between gap-2 text-[0.7rem]">
                  <span className="truncate text-soft">
                    <span aria-hidden="true">{track.emoji}</span> {track.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-white/40">
                    {formatMinutes(track.weekMinutes)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${Math.min(100, (track.weekMinutes / maxTrack) * 100)}%`,
                      backgroundColor: track.color || accent,
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="relative mt-5">
        <p className="eyebrow">Goals in motion</p>
        <div className="mt-2 space-y-1.5">
          {member.goals.length === 0 ? (
            <p className="text-xs text-white/30">No active goals yet.</p>
          ) : (
            member.goals.map((goal) => (
              <div
                key={goal.id}
                className="flex items-center justify-between gap-3 text-[0.72rem]"
              >
                <span className="truncate text-soft">{goal.title}</span>
                <span className="tabular-nums text-white/45">{goal.progress}%</span>
              </div>
            ))
          )}
        </div>
      </div>
    </article>
  );
}

function StatTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone: "samu" | "sansu" | "team" | "mint";
}) {
  const colors: Record<string, string> = {
    samu: MEMBERS.samu.accent,
    sansu: MEMBERS.sansu.accent,
    team: TEAM_COLOR,
    mint: "#34d399",
  };
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-3">
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-white/35">
        {label}
      </p>
      <p
        className="mt-0.5 font-display text-xl font-bold tabular-nums text-white"
        style={{ color: colors[tone] }}
      >
        {value}
      </p>
      {hint ? <p className="text-[0.65rem] text-white/30">{hint}</p> : null}
    </div>
  );
}

export default function DuoPage() {
  const [date] = useState(() => todayISO());
  const dashboard = useApi<Dashboard>(`dashboard:${date}`, () =>
    api.getDashboard(date),
  );
  const me = useApi<Me>("me", () => api.getMe());

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [cheerError, setCheerError] = useState<string | null>(null);
  const [cheerNotice, setCheerNotice] = useState<string | null>(null);

  const partnerName = me.data?.partner.nickname ?? "your partner";

  async function handleSendCheer() {
    const trimmed = message.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setCheerError(null);
    setCheerNotice(null);

    try {
      await api.sendCheer(trimmed);
      setMessage("");
      setCheerNotice(`Cheer delivered to ${partnerName}. ❤️`);
    } catch (caught) {
      setCheerError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  }

  if (dashboard.error && !dashboard.data) {
    return (
      <div className="animate-fade-up">
        <ErrorNote message={dashboard.error} onRetry={dashboard.reload} />
      </div>
    );
  }

  if (!dashboard.data) {
    return (
      <div className="animate-fade-up space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-72" />
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  const data = dashboard.data;
  const { team } = data;
  const xpPercent =
    team.xpForNextLevel > 0 ? (team.xpIntoLevel / team.xpForNextLevel) * 100 : 0;

  return (
    <div className="animate-fade-up space-y-6">
      <header>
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

      <SectionCard className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -left-20 -top-24 size-72 rounded-full bg-amber-500/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-16 -bottom-24 size-72 rounded-full bg-rose-500/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
          <Ring
            progress={xpPercent}
            size={104}
            stroke={8}
            color={TEAM_COLOR}
            label={`Team level ${team.level}, ${Math.round(xpPercent)}% to next level`}
          >
            <div className="leading-none">
              <p className="font-display text-3xl font-bold text-white">
                {team.level}
              </p>
              <p className="mt-1 text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-white/40">
                level
              </p>
            </div>
          </Ring>

          <div className="min-w-0 flex-1">
            <p className="eyebrow">Team level · {team.levelTitle}</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {team.levelTitle} mode, together.
            </h2>
            <p className="mt-1 text-sm text-muted">
              {team.xpIntoLevel} of {team.xpForNextLevel} XP into this level. The
              next title is closer than it looks.
            </p>
            <ProgressBar
              className="mt-3"
              value={xpPercent}
              tone="team"
              size="lg"
              label="Team XP"
            />
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-500/[0.12] to-rose-500/[0.06] px-4 py-3">
            <span className="animate-float text-3xl" aria-hidden="true">
              🔥
            </span>
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-white">
                {team.streak}
              </p>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-amber-200/70">
                day team streak
              </p>
              <p className="mt-0.5 text-[0.65rem] text-white/35">
                best {team.bestStreak}
              </p>
            </div>
          </div>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile
            label="Week focus"
            value={formatMinutes(team.weekFocusMinutes)}
            tone="team"
          />
          <StatTile
            label="Week tasks"
            value={String(team.weekTasksDone)}
            tone="mint"
          />
          <StatTile
            label="Today together"
            value={`${team.todayTasksDone}/${team.todayTasksTotal}`}
            tone="samu"
          />
          <StatTile
            label="Best streak"
            value={`${team.bestStreak}d`}
            tone="sansu"
          />
        </div>
      </SectionCard>

      <div className="grid gap-6 md:grid-cols-2">
        <MemberCard member={data.members.samu} />
        <MemberCard member={data.members.sansu} />
      </div>

      <SectionCard>
        <SectionHeader
          icon={<UsersIcon size={17} />}
          title="12 weeks of showing up"
          hint="Twelve columns, seven days each. Two halves: Samu and Sansu."
        />
        <Heatmap days={team.heatmap} />
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <SectionCard>
            <SectionHeader
              icon={<SendIcon size={17} />}
              title={`Send a cheer to ${partnerName}`}
              hint="Cheap to send. Illegal to underestimate."
            />

            <div className="flex flex-wrap gap-2">
              {QUICK_CHEERS.map((cheer) => (
                <button
                  key={cheer}
                  type="button"
                  className={cn("chip", message === cheer && "chip-active")}
                  onClick={() => setMessage(cheer)}
                >
                  {cheer}
                </button>
              ))}
            </div>

            <div className="mt-3">
              <label htmlFor="cheer-message" className="sr-only">
                Cheer message
              </label>
              <textarea
                id="cheer-message"
                rows={3}
                maxLength={280}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={`Tell ${partnerName} what you noticed today…`}
                className="field resize-y"
              />
              <div className="mt-1.5 flex items-center justify-between text-[0.68rem] text-white/35">
                <span>Specific beats generic. You know them.</span>
                <span className="tabular-nums">{message.length}/280</span>
              </div>
            </div>

            {cheerError ? (
              <div className="mt-3">
                <ErrorNote message={cheerError} />
              </div>
            ) : null}
            {cheerNotice ? (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/20 bg-emerald-500/[0.08] px-3 py-2 text-xs font-medium text-emerald-200">
                <SparklesIcon size={14} />
                {cheerNotice}
              </p>
            ) : null}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                className="btn-primary"
                onClick={handleSendCheer}
                disabled={sending || message.trim().length === 0}
              >
                <SendIcon size={15} />
                {sending ? "Sending…" : "Send cheer"}
              </button>
            </div>
          </SectionCard>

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
              <footer className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-white/40">
                — {data.quote.author}
              </footer>
            </blockquote>
          </SectionCard>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <SectionCard>
            <SectionHeader
              icon={<CalendarIcon size={17} />}
              title="Deadlines ahead"
              hint="Shared. Counted down. No surprises."
            />

            {data.deadlines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.015] px-4 py-8 text-center">
                <p className="text-2xl" aria-hidden="true">
                  🌤️
                </p>
                <p className="mt-2 text-sm font-medium text-white">
                  No deadlines in sight.
                </p>
                <p className="mt-1 text-xs text-muted">
                  Rare air. Use it to get ahead.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {data.deadlines.map((deadline) => {
                  const tone = whoTone(deadline.who);
                  return (
                    <li
                      key={deadline.id}
                      className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
                    >
                      <div
                        className="grid size-12 shrink-0 place-items-center rounded-xl border text-center"
                        style={{
                          borderColor: hexToRgba(tone.color, 0.25),
                          backgroundColor: hexToRgba(tone.color, 0.1),
                        }}
                      >
                        <span className="font-display text-lg font-bold leading-none tabular-nums text-white">
                          {deadline.daysLeft}
                        </span>
                        <span className="mt-0.5 text-[0.5rem] font-semibold uppercase tracking-[0.08em] text-white/40">
                          {deadline.daysLeft === 1 ? "day" : "days"}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">
                          {deadline.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className="badge"
                            style={{
                              backgroundColor: hexToRgba(tone.color, 0.12),
                              color: tone.color,
                            }}
                          >
                            {tone.label}
                          </span>
                          {deadline.isEstimate ? (
                            <span className="badge border border-white/10 bg-white/[0.04] text-white/45">
                              estimate
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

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
    </div>
  );
}
