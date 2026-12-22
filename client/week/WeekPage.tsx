"use client";

import { useMemo, useRef, useState } from "react";
import { api } from "@/client/core/api";
import { formatLongDate, zoneClock } from "@/client/core/dates";
import { useNow } from "@/client/core/useNow";
import { StaleNotice } from "@/client/ui/StaleNotice";
import type { Block, IsoDate, UserId } from "@/shared/types";
import { DayAgenda } from "./DayAgenda";
import { ClassList, DeadlineList, GoalList, NoteList } from "./PlannerLists";
import { StudyTogether } from "./StudyTogether";
import { useWeekData, type WeekData } from "./useWeekData";
import { buildAgendaItems, type AgendaItem } from "./weekAgenda";
import { FoldedCalendar } from "./WeekArt";
import { WeekEditor, type Editing } from "./WeekEditor";
import { dayMarks, studySlot, weekRecap } from "./weekInsights";
import { WeekNav, type WhoFilter } from "./WeekNav";
import { WeekRecap } from "./WeekRecap";

const PAGE =
  "space-y-6 min-[1180px]:grid min-[1180px]:grid-cols-[560px_368px] min-[1180px]:items-start min-[1180px]:gap-x-8 min-[1180px]:gap-y-6 min-[1180px]:space-y-0";

export function WeekPage({
  initial,
  monday,
  initialDate,
}: {
  initial: WeekData;
  monday: IsoDate;
  initialDate: IsoDate;
}) {
  const { data, stale, refresh } = useWeekData(initial, monday);
  const { week, classes, deadlines, goals, notes } = data;
  const { me, days, tracks } = week;
  const [date, setDate] = useState(initialDate);
  const [who, setWho] = useState<WhoFilter>("both");
  const [ticking, setTicking] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Each opening gets its own number, so a save that finishes late cannot close a newer editor.
  const [open, setOpen] = useState<{ number: number; editing: Editing } | null>(null);
  const openings = useRef(0);
  const now = useNow(60_000);

  const agendas = useMemo(() => {
    const nameOf = (id: UserId) => (id === me.id ? "You" : me.partner.nickname);
    const labelWho = (choice: WhoFilter) => (choice === "both" ? "Both" : nameOf(choice));
    return days.map((day) => buildAgendaItems(day, who, me.timeZone, tracks, nameOf, labelWho));
  }, [days, who, me, tracks]);
  const items = agendas[days.findIndex((day) => day.date === date)] ?? [];
  const studyAt = who === "both" ? studySlot(items, date, me.today, zoneClock(now, me.timeZone).time) : null;

  function edit(editing: Editing) {
    openings.current += 1;
    setOpen({ number: openings.current, editing });
  }

  function opener(item: AgendaItem): (() => void) | null {
    const id = Number(item.id.slice(2));
    if (item.block) return () => edit({ kind: "block", record: item.block! });
    if (item.slot) return () => edit({ kind: "class", record: item.slot! });
    if (item.kind === "Deadline") {
      const record = deadlines.find((deadline) => deadline.id === id);
      return record ? () => edit({ kind: "deadline", record }) : null;
    }
    if (item.kind === "Goal") {
      const record = goals.find((goal) => goal.id === id);
      return record ? () => edit({ kind: "goal", record }) : null;
    }
    return null;
  }

  async function tick(block: Block) {
    setTicking(block.id);
    setError(null);
    try {
      await api.updateBlock(block.id, { done: !block.done });
      await refresh();
    } catch {
      setError("Couldn’t update block. Try again.");
    } finally {
      setTicking(null);
    }
  }

  return (
    <div className={PAGE}>
      <div className="flex items-center justify-between gap-4 min-[1180px]:col-span-2">
        <div className="flex items-center gap-3">
          <h1 className="text-[1.875rem] leading-[2.25rem] font-[650] text-ink">Week</h1>
          <FoldedCalendar />
        </div>
        <WeekRecap recap={weekRecap(days, me.today)} from={monday} />
      </div>

      <div className="space-y-5">
        <WeekNav
          me={me}
          days={days}
          monday={monday}
          date={date}
          marks={agendas.map(dayMarks)}
          onDate={setDate}
          who={who}
          onWho={setWho}
        />
        <section aria-label="Plan for the day" className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">
              {formatLongDate(date)}
            </h2>
            <button
              type="button"
              className="btn-primary"
              onClick={() => edit({ kind: "block", record: null })}
            >
              Add block
            </button>
          </div>
          <DayAgenda
            items={items}
            emptyText={date === me.today ? "Free today" : `Free on ${formatLongDate(date)}`}
            meId={me.id}
            canTick={(block) => block.date <= me.today && ticking !== block.id}
            onTick={(block) => void tick(block)}
            opener={opener}
          />
          <StudyTogether
            time={studyAt}
            onPlan={(time) => edit({ kind: "block", record: null, studyAt: time })}
          />
        </section>
        {error ? (
          <p role="alert" className="error-text">
            {error}
          </p>
        ) : null}
        <StaleNotice stale={stale} onRetry={refresh} />
      </div>

      <div className="space-y-6">
        <DeadlineList me={me} items={deadlines} onOpen={(record) => edit({ kind: "deadline", record })} />
        <GoalList me={me} items={goals} tracks={tracks} onOpen={(record) => edit({ kind: "goal", record })} />
        <NoteList me={me} items={notes} onOpen={(record) => edit({ kind: "note", record })} />
        <ClassList me={me} items={classes} onOpen={(record) => edit({ kind: "class", record })} />
      </div>

      {open ? (
        <WeekEditor
          key={open.number}
          editing={open.editing}
          data={data}
          date={date}
          onClose={() => setOpen((current) => (current?.number === open.number ? null : current))}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}
