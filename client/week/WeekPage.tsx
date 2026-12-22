"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { Block, Deadline, Goal, Note, ClassSlot, UserId, Week } from "@/shared/types";
import { api } from "@/client/core/api";
import { clockMinutes, formatLongDate, zoneClock } from "@/client/core/dates";
import { useNow } from "@/client/core/useNow";
import { BlockSheet, type BlockPreset } from "./BlockSheet";
import { ClassSheet } from "./ClassSheet";
import { DayAgenda } from "./DayAgenda";
import { DeadlineSheet } from "./DeadlineSheet";
import { GoalSheet } from "./GoalSheet";
import { NoteSheet } from "./WeekNoteSheet";
import { StudyTogether } from "./StudyTogether";
import { FoldedCalendar } from "./WeekArt";
import { buildAgendaItems } from "./weekAgenda";
import { allStepsDone, clockLabel, dayMarks, goalGlimpse, studySlot, weekRecap } from "./weekInsights";
import { WeekNav, type WhoFilter } from "./WeekNav";
import { WeekRecap } from "./WeekRecap";
import { WeekSidebar } from "./WeekSidebar";
import { useWeekData } from "./useWeekData";

type SheetKind = "class" | "deadline" | "goal" | "note" | "block";

const GRID =
  "space-y-6 min-[1180px]:grid min-[1180px]:grid-cols-[560px_368px] min-[1180px]:items-start " +
  "min-[1180px]:gap-x-8 min-[1180px]:gap-y-6 min-[1180px]:space-y-0";

export function WeekPage({
  initial,
  selectedDate,
  explicitDate = false,
}: {
  initial: Week;
  selectedDate: string;
  explicitDate?: boolean;
}) {
  const { data, from, date, setDate, msg, setMsg, loaded, notes, goals, deadlines, classes, refresh } =
    useWeekData(initial, selectedDate, explicitDate);
  const [who, setWho] = useState<WhoFilter>("both");
  const [busyBlock, setBusyBlock] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  // Editors work from the record as it was when opened. Refreshes never remount them, and a record
  // deleted elsewhere keeps its draft (the sheet offers save-as-new or discard instead).
  const [editClass, setEditClass] = useState<ClassSlot | null>(null);
  const [editBlock, setEditBlock] = useState<Block | null>(null);
  const [preset, setPreset] = useState<BlockPreset | null>(null);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [editDeadline, setEditDeadline] = useState<Deadline | null>(null);
  const [editNote, setEditNote] = useState<Note | null>(null);
  const [sheetDate, setSheetDate] = useState(selectedDate);
  // Each opening of an editor gets a token; a late close from an earlier editor is ignored.
  const [editor, setEditor] = useState(0);
  const editorRef = useRef(0);
  const now = useNow(60_000);

  const { me, tracks } = data;
  const today = me.today;
  const tz = me.timeZone;
  const day = data.days.find((d) => d.date === date) ?? data.days[0];
  const meId = me.id;
  const partnerId = me.partner.id;
  const nameOf = useCallback(
    (id: UserId) => (id === meId ? "You" : me.partner.nickname),
    [meId, me.partner.nickname],
  );
  const labelWho = useCallback((w: WhoFilter) => (w === "both" ? "Both" : nameOf(w)), [nameOf]);
  const tracksOf = (owner: UserId) => tracks.filter((t) => t.userId === owner);

  const agendas = useMemo(
    () => data.days.map((d) => buildAgendaItems(d, who, tz, tracks, nameOf, labelWho)),
    [data.days, who, tz, tracks, labelWho, nameOf],
  );
  const dayIndex = day ? data.days.indexOf(day) : -1;
  const agendaItems = dayIndex >= 0 ? agendas[dayIndex] : [];
  const marks = useMemo(() => agendas.map(dayMarks), [agendas]);
  const slot = who === "both" ? studySlot(agendaItems, date, today, zoneClock(now, tz).time) : null;
  const recap = useMemo(() => weekRecap(data.days, today), [data.days, today]);
  const glimpses = useMemo(
    () => ({ samu: goalGlimpse(goals, "samu", tracks), sansu: goalGlimpse(goals, "sansu", tracks) }),
    [goals, tracks],
  );

  async function toggleBlock(b: Block) {
    if (b.date > today || b.userId !== meId) return;
    setBusyBlock(b.id);
    setMsg(null);
    try {
      await api.updateBlock(b.id, { done: !b.done });
      await refresh();
    } catch {
      setMsg("Couldn’t update block. Try again.");
    } finally {
      setBusyBlock(null);
    }
  }

  function openSheet(kind: SheetKind) {
    editorRef.current += 1;
    setEditor(editorRef.current);
    setSheet(kind);
  }
  const closeEditor = (token: number) => () => {
    if (editorRef.current === token) setSheet(null);
  };
  function openBlock(b: Block | null, start?: string) {
    setEditBlock(b);
    setSheetDate(date);
    setPreset(
      start
        ? {
            title: "Study together",
            start,
            end: clockLabel(clockMinutes(start) + 30),
            note:
              `Only on your calendar. Invite ${me.partner.nickname} in Chat on Today, ` +
              "and you can each start your own Focus timer.",
          }
        : null,
    );
    openSheet("block");
  }
  const open = {
    classes: (c: ClassSlot | null) => {
      setEditClass(c);
      openSheet("class");
    },
    goal: (g: Goal | null) => {
      setEditGoal(g);
      openSheet("goal");
    },
    deadline: (d: Deadline | null) => {
      setEditDeadline(d);
      openSheet("deadline");
    },
    note: (n: Note | null) => {
      setEditNote(n);
      openSheet("note");
    },
  };

  // Live copies, looked up after each refresh. Lists are only trusted once they have loaded.
  const liveBlock = editBlock
    ? (data.days.flatMap((d) => d.blocks).find((b) => b.id === editBlock.id) ?? null)
    : null;
  const liveGoal = editGoal ? (goals.find((g) => g.id === editGoal.id) ?? null) : null;
  const blockGone = editBlock !== null && liveBlock === null;
  const classGone = loaded && editClass !== null && !classes.some((c) => c.id === editClass.id);
  const goalGone = loaded && editGoal !== null && liveGoal === null;
  const deadlineGone = loaded && editDeadline !== null && !deadlines.some((d) => d.id === editDeadline.id);
  const noteGone = loaded && editNote !== null && !notes.some((n) => n.id === editNote.id);
  const canEditGoal = !editGoal || editGoal.userId === meId;
  const canEditBlock = !editBlock || editBlock.userId === meId;
  const goalPaired =
    editGoal !== null && glimpses[meId]?.goal.id === editGoal.id && allStepsDone(glimpses[partnerId]);

  return (
    <div className={GRID}>
      <div className="flex items-center justify-between gap-4 min-[1180px]:col-span-2">
        <div className="flex items-center gap-3">
          <h1 className="text-[1.875rem] leading-[2.25rem] font-[650] text-ink">Week</h1>
          <FoldedCalendar />
        </div>
        <WeekRecap recap={recap} from={from} />
      </div>

      <div className="space-y-6">
        <WeekNav
          days={data.days}
          from={from}
          today={today}
          date={date}
          marks={marks}
          onDate={setDate}
          who={who}
          onWho={setWho}
          labelWho={labelWho}
        />

        <section className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">
              {formatLongDate(date)}
            </h2>
            <button type="button" className="btn-primary" onClick={() => openBlock(null)}>
              Add block
            </button>
          </div>
          <DayAgenda
            items={agendaItems}
            freeLabel={date === today ? "Free today" : `Free on ${formatLongDate(date)}`}
            meId={meId}
            today={today}
            busyBlock={busyBlock}
            onToggleBlock={(b) => void toggleBlock(b)}
            onEditBlock={openBlock}
            onEditClass={open.classes}
          />
          <StudyTogether time={slot} onPlan={(t) => openBlock(null, t)} />
        </section>

        {msg ? (
          <p role="alert" className="error-text">
            {msg}
          </p>
        ) : null}
      </div>

      <WeekSidebar
        me={me}
        today={today}
        tracks={tracks}
        classes={classes}
        deadlines={deadlines}
        goals={goals}
        notes={notes}
        glimpses={glimpses}
        labelWho={labelWho}
        nameOf={nameOf}
        open={open}
      />

      <BlockSheet
        key={`block-${sheet === "block"}-${editBlock?.id ?? "new"}-${editor}`}
        open={sheet === "block"}
        onClose={closeEditor(editor)}
        date={sheetDate}
        today={today}
        timeZone={tz}
        tracks={tracksOf(editBlock?.userId ?? meId)}
        block={editBlock}
        preset={preset}
        missing={blockGone}
        readOnly={!canEditBlock}
        onSaved={refresh}
      />
      <ClassSheet
        key={`class-${sheet === "class"}-${editClass?.id ?? "new"}-${editor}`}
        open={sheet === "class"}
        onClose={closeEditor(editor)}
        initial={editClass}
        missing={classGone}
        onSaved={refresh}
      />
      <DeadlineSheet
        key={`deadline-${sheet === "deadline"}-${editDeadline?.id ?? "new"}-${editor}`}
        open={sheet === "deadline"}
        onClose={closeEditor(editor)}
        initial={editDeadline}
        missing={deadlineGone}
        selectedDate={date}
        onSaved={refresh}
      />
      <GoalSheet
        key={`goal-${sheet === "goal"}-${editGoal?.id ?? "new"}-${editor}`}
        open={sheet === "goal"}
        onClose={closeEditor(editor)}
        initial={editGoal}
        live={liveGoal}
        missing={goalGone}
        tracks={tracksOf(editGoal?.userId ?? meId)}
        readOnly={!canEditGoal}
        paired={goalPaired}
        onSaved={refresh}
      />
      <NoteSheet
        key={`note-${sheet === "note"}-${editNote?.id ?? "new"}-${editor}`}
        open={sheet === "note"}
        onClose={closeEditor(editor)}
        initial={editNote}
        missing={noteGone}
        meId={meId}
        partnerName={me.partner.nickname}
        onSaved={refresh}
      />
    </div>
  );
}
