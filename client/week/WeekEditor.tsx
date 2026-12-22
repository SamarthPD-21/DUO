"use client";

import type { Block, ClassSlot, Deadline, Goal, IsoDate, Note, UserId } from "@/shared/types";
import { BlockSheet } from "./BlockSheet";
import { ClassSheet } from "./ClassSheet";
import { DeadlineSheet } from "./DeadlineSheet";
import { GoalSheet } from "./GoalSheet";
import { NoteSheet } from "./NoteSheet";
import type { WeekData } from "./useWeekData";
import { allStepsDone, goalGlimpse } from "./weekInsights";

/** What is being edited. The record is kept as it was when opened; null means a new one. */
export type Editing =
  | { kind: "block"; record: Block | null; studyAt?: string }
  | { kind: "class"; record: ClassSlot | null }
  | { kind: "deadline"; record: Deadline | null }
  | { kind: "goal"; record: Goal | null }
  | { kind: "note"; record: Note | null };

const isGone = (record: { id: number } | null, current: { id: number }[]) =>
  record !== null && !current.some(({ id }) => id === record.id);

/** The one open editor on Week. */
export function WeekEditor({
  editing,
  data,
  date,
  onClose,
  onSaved,
}: {
  editing: Editing;
  data: WeekData;
  /** The day new blocks and deadlines start on. */
  date: IsoDate;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { me, tracks, days } = data.week;
  const tracksOf = (owner: UserId) => tracks.filter((track) => track.userId === owner);
  const shared = { onClose, onSaved };

  switch (editing.kind) {
    case "block": {
      const { record, studyAt } = editing;
      return (
        <BlockSheet
          {...shared}
          record={record}
          missing={isGone(
            record,
            days.flatMap((day) => day.blocks),
          )}
          me={me}
          date={date}
          tracks={tracksOf(record?.userId ?? me.id)}
          studyAt={studyAt}
        />
      );
    }
    case "class":
      return (
        <ClassSheet {...shared} record={editing.record} missing={isGone(editing.record, data.classes)} />
      );
    case "deadline":
      return (
        <DeadlineSheet
          {...shared}
          record={editing.record}
          missing={isGone(editing.record, data.deadlines)}
          date={date}
        />
      );
    case "goal": {
      const { record } = editing;
      const isFeatured = record !== null && goalGlimpse(data.goals, me.id, tracks)?.goal.id === record.id;
      return (
        <GoalSheet
          {...shared}
          record={record}
          live={data.goals.find((goal) => goal.id === record?.id) ?? null}
          missing={isGone(record, data.goals)}
          meId={me.id}
          tracks={tracksOf(record?.userId ?? me.id)}
          paired={isFeatured && allStepsDone(goalGlimpse(data.goals, me.partner.id, tracks))}
        />
      );
    }
    case "note":
      return (
        <NoteSheet {...shared} record={editing.record} missing={isGone(editing.record, data.notes)} me={me} />
      );
  }
}
