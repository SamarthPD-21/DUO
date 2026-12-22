"use client";

import { daysBetween, sayDate, sayDue } from "@/client/core/dates";
import type { ClassSlot, Deadline, Goal, IsoDate, Me, Note, Track } from "@/shared/types";
import { PlannerSection, RecordRow } from "./PlannerSection";
import { WEEKDAYS } from "./weekAgenda";
import { DrawnCheck, IdentityMark } from "./WeekArt";
import { allStepsDone, goalGlimpse } from "./weekInsights";

type ListProps<T> = { me: Me; items: T[]; onOpen: (record: T | null) => void };

const SOON_DAYS = 2;

function nameOf(who: Deadline["who"], me: Me) {
  if (who === "both") return "Both";
  return who === me.id ? "You" : me.partner.nickname;
}

/** Soonest first; past ones fold away. */
export function DeadlineList({ me, items, onOpen }: ListProps<Deadline>) {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const row = (deadline: Deadline) => {
    const days = daysBetween(me.today, deadline.date);
    return (
      <RecordRow
        key={deadline.id}
        title={`${deadline.title}${deadline.isEstimate ? " (estimated)" : ""}`}
        meta={
          <>
            <IdentityMark who={deadline.who} />
            {nameOf(deadline.who, me)}
          </>
        }
        aside={
          <span className={days >= 0 && days <= SOON_DAYS ? "font-semibold text-clay" : "text-graphite"}>
            {days >= 0 ? sayDue(deadline.date, me.today) : sayDate(deadline.date, me.today)}
          </span>
        }
        quiet={days < 0}
        onOpen={() => onOpen(deadline)}
      />
    );
  };
  const past = sorted.filter((deadline) => deadline.date < me.today).reverse();
  return (
    <PlannerSection
      title="Deadlines"
      noun="deadlines"
      addLabel="Add deadline"
      onAdd={() => onOpen(null)}
      empty={past.length > 0 ? "Nothing coming up." : "No deadlines yet."}
      rows={sorted.filter((deadline) => deadline.date >= me.today).map(row)}
    >
      {past.length > 0 ? (
        <details>
          <summary className="meta flex min-h-[44px] cursor-pointer list-none items-center font-semibold">
            Past deadlines ({past.length})
          </summary>
          <ul className="divide-y divide-rule">{past.map(row)}</ul>
        </details>
      ) : null}
    </PlannerSection>
  );
}

/** Each person's nearest goal first, then everything else still active, then finished ones. */
export function GoalList({ me, items, tracks, onOpen }: ListProps<Goal> & { tracks: Track[] }) {
  const mine = goalGlimpse(items, me.id, tracks);
  const theirs = goalGlimpse(items, me.partner.id, tracks);
  const rank = (goal: Goal) => {
    if (goal.status === "done") return 3;
    if (goal.id === mine?.goal.id) return 0;
    return goal.id === theirs?.goal.id ? 1 : 2;
  };
  const target = (goal: Goal) => goal.targetDate ?? "9999";
  const sorted = [...items].sort(
    (a, b) => rank(a) - rank(b) || target(a).localeCompare(target(b)) || a.id - b.id,
  );
  return (
    <PlannerSection
      title="Goals"
      noun="goals"
      addLabel="Add goal"
      onAdd={() => onOpen(null)}
      empty="No goals yet."
      intro={
        allStepsDone(mine) && allStepsDone(theirs) ? (
          <p className="meta flex items-center gap-2 pb-2">
            <DrawnCheck paired />
            Both featured goals have every step done
          </p>
        ) : null
      }
      rows={sorted.map((goal) => (
        <GoalRow key={goal.id} goal={goal} me={me} tracks={tracks} onOpen={() => onOpen(goal)} />
      ))}
    />
  );
}

function GoalRow({ goal, me, tracks, onOpen }: { goal: Goal; me: Me; tracks: Track[]; onOpen: () => void }) {
  const total = goal.milestones.length;
  const done = goal.milestones.filter((step) => step.done).length;
  const next = [...goal.milestones].sort((a, b) => a.sort - b.sort || a.id - b.id).find((step) => !step.done);
  const track = tracks.find((candidate) => candidate.id === goal.trackId)?.name;
  const finished = goal.status === "done";
  const about = [
    nameOf(goal.userId, me),
    track,
    !finished && next && `Next: ${next.title}`,
    !finished && goal.targetDate && `by ${sayDate(goal.targetDate, me.today)}`,
  ];
  return (
    <RecordRow
      title={goal.title}
      meta={
        <>
          <IdentityMark who={goal.userId} />
          <span className="min-w-0 break-words">{about.filter(Boolean).join(" · ")}</span>
        </>
      }
      aside={
        finished ? (
          <span className="text-pine">Done</span>
        ) : total > 0 ? (
          <span className="tabular-nums text-graphite">
            {done}/{total}
          </span>
        ) : null
      }
      quiet={finished}
      onOpen={onOpen}
    />
  );
}

/** Pinned notes first, then the most recently changed. */
export function NoteList({ me, items, onOpen }: ListProps<Note>) {
  const sorted = [...items].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt || b.id - a.id,
  );
  return (
    <PlannerSection
      title="Shared notes"
      noun="notes"
      addLabel="Add note"
      onAdd={() => onOpen(null)}
      empty="No notes yet."
      rows={sorted.map((note) => (
        <RecordRow
          key={note.id}
          title={note.title || "Untitled note"}
          meta={
            <span className="min-w-0 truncate">
              {note.pinned ? "Pinned · " : ""}
              Edited by {note.updatedBy === me.id ? "you" : me.partner.nickname}
              {note.body.trim() ? ` · ${note.body.trim().split("\n")[0]}` : ""}
            </span>
          }
          onOpen={() => onOpen(note)}
        />
      ))}
    />
  );
}

/** The weekly timetable, starting from today's classes. */
export function ClassList({ me, items, onOpen }: ListProps<ClassSlot>) {
  const today = weekdayNumber(me.today);
  const daysAway = (slot: ClassSlot) => (slot.weekday - today + 7) % 7;
  const sorted = [...items].sort(
    (a, b) => daysAway(a) - daysAway(b) || a.start.localeCompare(b.start) || a.id - b.id,
  );
  return (
    <PlannerSection
      title="Classes"
      noun="classes"
      addLabel="Add class"
      onAdd={() => onOpen(null)}
      empty="No classes yet."
      rows={sorted.map((slot) => (
        <RecordRow
          key={slot.id}
          title={slot.title}
          meta={
            <>
              <IdentityMark who={slot.who} />
              {nameOf(slot.who, me)}
              {slot.location ? ` · ${slot.location}` : ""}
            </>
          }
          aside={
            <span className="tabular-nums text-graphite">
              {WEEKDAYS[slot.weekday - 1]} {slot.start}–{slot.end}
            </span>
          }
          onOpen={() => onOpen(slot)}
        />
      ))}
    />
  );
}

const weekdayNumber = (date: IsoDate) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
