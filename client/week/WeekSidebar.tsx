"use client";

import type { Deadline, Goal, Me, Note, ClassSlot, Track, UserId } from "@/shared/types";
import { Disclosure } from "./Disclosure";
import { GoalList } from "./GoalList";
import { ClassList, DeadlineList, NoteList } from "./WeekLists";
import { DrawnCheck, IdentityMark } from "./WeekArt";
import { allStepsDone, pinnedNote, type GoalGlimpse } from "./weekInsights";

type Who = UserId | "both";

function nextDeadlineLabel(upcoming: Deadline[], today: string): string | null {
  if (upcoming.length === 0) return null;
  const d = upcoming[0];
  const diff = Math.round((Date.parse(`${d.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  if (diff === 0) return `Next deadline · ${d.title} today`;
  if (diff === 1) return `Next deadline · ${d.title} tomorrow`;
  return `Next deadline · ${d.title} in ${diff} days`;
}

function GlimpseLine({ name, owner, g }: { name: string; owner: UserId; g: GoalGlimpse }) {
  const step = g.next ? g.next.title : g.total === 0 ? "No steps yet" : "All steps done";
  return (
    <span className="flex items-center gap-1.5" data-testid={`goal-glimpse-${owner}`}>
      <IdentityMark who={owner} />
      <span className="min-w-0 break-words">
        {name} · {g.track ?? "Goal"} · {step}
        {g.total > 0 ? (
          <span className="tabular-nums">
            {" "}
            · {g.done}/{g.total}
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** Side-by-side next steps of each person's nearest active goal, and a tied pair of checks when both are done. */
function GoalsPreview({ me, glimpses }: { me: Me; glimpses: Record<UserId, GoalGlimpse | null> }) {
  const order: UserId[] = [me.id, me.partner.id];
  const nameOf = (u: UserId) => (u === me.id ? me.nickname : me.partner.nickname);
  const lines = order.filter((u) => glimpses[u] !== null);
  if (lines.length === 0) return null;
  const both = allStepsDone(glimpses.samu) && allStepsDone(glimpses.sansu);
  return (
    <>
      {lines.map((u) => {
        const g = glimpses[u];
        return g ? <GlimpseLine key={u} name={nameOf(u)} owner={u} g={g} /> : null;
      })}
      {both ? (
        <span className="flex items-center gap-1.5">
          <DrawnCheck paired />
          <span>Both featured goals have every step done</span>
        </span>
      ) : null}
    </>
  );
}

function NotePreview({ note, me }: { note: Note | null; me: Me }) {
  if (!note) return null;
  const who = note.updatedBy === me.id ? "you" : me.partner.nickname;
  return (
    <span className="block break-words" data-testid="pinned-note-preview">
      Pinned · {note.title || "Untitled note"} · last edited by {who}
    </span>
  );
}

/** Classes, deadlines, goals and shared notes, each folded with a glimpse of what is inside. */
export function WeekSidebar({
  me,
  today,
  tracks,
  classes,
  deadlines,
  goals,
  notes,
  glimpses,
  labelWho,
  nameOf,
  open,
}: {
  me: Me;
  today: string;
  tracks: Track[];
  classes: ClassSlot[];
  deadlines: Deadline[];
  goals: Goal[];
  notes: Note[];
  glimpses: Record<UserId, GoalGlimpse | null>;
  labelWho: (w: Who) => string;
  nameOf: (id: UserId) => string;
  open: {
    classes: (c: ClassSlot | null) => void;
    deadline: (d: Deadline | null) => void;
    goal: (g: Goal | null) => void;
    note: (n: Note | null) => void;
  };
}) {
  const upcoming = deadlines
    .filter((d) => d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const past = deadlines
    .filter((d) => d.date < today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return (
    <div className="space-y-2">
      <Disclosure
        title="Classes"
        count={classes.length}
        actionLabel="Add class"
        onAction={() => open.classes(null)}
      >
        <ClassList classes={classes} labelWho={labelWho} onEdit={open.classes} />
      </Disclosure>
      <Disclosure
        title="Deadlines"
        count={deadlines.length}
        hint={nextDeadlineLabel(upcoming, today)}
        actionLabel="Add deadline"
        onAction={() => open.deadline(null)}
      >
        <DeadlineList upcoming={upcoming} past={past} labelWho={labelWho} onEdit={open.deadline} />
      </Disclosure>
      <Disclosure
        title="Goals"
        count={goals.length}
        hint={<GoalsPreview me={me} glimpses={glimpses} />}
        actionLabel="Add goal"
        onAction={() => open.goal(null)}
      >
        {goals.length === 0 ? (
          <p className="meta">No goals.</p>
        ) : (
          <GoalList goals={goals} meId={me.id} tracks={tracks} nameOf={nameOf} onOpen={open.goal} />
        )}
      </Disclosure>
      <Disclosure
        title="Shared notes"
        count={notes.length}
        hint={<NotePreview note={pinnedNote(notes)} me={me} />}
        actionLabel="Add note"
        onAction={() => open.note(null)}
      >
        <NoteList notes={notes} meId={me.id} partnerName={me.partner.nickname} onOpen={open.note} />
      </Disclosure>
    </div>
  );
}
