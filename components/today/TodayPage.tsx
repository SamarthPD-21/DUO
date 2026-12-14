"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useDayCelebration } from "@/lib/client/hooks/useDayCelebration";
import { useDayData } from "@/lib/client/hooks/useDayData";
import { useMe } from "@/lib/client/hooks/useMe";
import { MEMBERS } from "@/lib/client/theme";
import type { Track } from "@/lib/types";
import CheckinForm from "./CheckinForm";
import { DateRow } from "./DateRow";
import { dayProgress } from "./dayProgress";
import { DayWon } from "./DayWon";
import { DsaCard } from "./DsaCard";
import FocusTimer from "./focus/FocusTimer";
import { DayGoalsPanel } from "./goals/DayGoalsPanel";
import { MissionField } from "./MissionField";
import { PartnerStrip } from "./PartnerStrip";
import TasksPanel from "./tasks/TasksPanel";

/**
 * Today, top to bottom: date, the DSA target (the main priority), the mission, three goals, tasks,
 * Focus and Check in as sheets, and the partner's day. Every DSA problem in the target, goal and
 * task is one brick of the day wall; laying the last brick wins the day.
 */
export default function TodayPage() {
  const me = useMe();
  const color = MEMBERS[me.id].accent;
  const [date, setDate] = useState(() => todayISO());
  const [confirmed, setConfirmed] = useState(0);
  const currentDate = useRef(date);
  useEffect(() => {
    currentDate.current = date;
  }, [date]);
  const day = useDayData(date);
  const tracks = useApi<Track[]>("tracks", () => api.getTracks());

  const trackList = useMemo(() => tracks.data ?? [], [tracks.data]);
  const taskList = useMemo(() => day.tasks.data ?? [], [day.tasks.data]);
  const plans = day.plans.data;
  const { mine, partner, ownDsa, partnerDsa } = dayProgress({
    me, date, today: todayISO(), tasks: taskList, plans, dashboard: day.dashboard.data,
  });
  // The dashboard carries the DSA bricks, so the wall only counts as ready once it has loaded too.
  const ready = day.tasks.data !== null && plans !== null && (day.dashboard.data !== null || day.dashboard.error !== null);
  const isFuture = date > todayISO();

  const { wonAt, dismissWin } = useDayCelebration({
    userId: me.id, date, done: mine.done, total: mine.total, confirmed,
  });
  const onTickConfirmed = useCallback(() => setConfirmed((count) => count + 1), []);
  // A tick that lands after the date changed belongs to another day's wall.
  const tickFor = useCallback(
    (forDate: string) => () => {
      if (currentDate.current === forDate) onTickConfirmed();
    },
    [onTickConfirmed],
  );

  const { setData: setPlans, reload: reloadPlans } = day.plans;
  const saveMission = useCallback(
    async (mission: string) => {
      const forDate = date;
      await api.setMission(forDate, mission);
      if (currentDate.current !== forDate) return;
      setPlans((previous) => (previous ? { ...previous, [me.id]: { ...previous[me.id], mission } } : previous));
    },
    [date, me.id, setPlans],
  );
  const focusMinutes = (day.focus.data ?? []).reduce((sum, session) => sum + session.minutes, 0);

  return (
    <>
      <section
        aria-labelledby="day-heading"
        className="mx-auto min-w-0 max-w-2xl space-y-6"
        data-testid="my-progress"
        data-done={mine.done}
        data-total={mine.total}
        data-ready={ready}
      >
        <DateRow date={date} onDateChange={setDate} mine={mine} ready={ready} />

        {isFuture || (!ownDsa && day.dashboard.error) ? null : <DsaCard dsa={ownDsa} color={color} />}

        {/* Your partner sits right under your DSA card: this is a two-person app. */}
        <PartnerStrip me={me} progress={partner} dsa={partnerDsa} mission={plans?.[me.partner.id].mission ?? ""} />

        <MissionField key={date} mission={plans?.[me.id].mission ?? ""} onSave={saveMission} />

        {plans ? (
          <DayGoalsPanel
            me={me}
            date={date}
            goals={plans[me.id].goals}
            setPlans={setPlans}
            reload={reloadPlans}
            onChanged={day.invalidate}
            onTickConfirmed={onTickConfirmed}
          />
        ) : null}

        <TasksPanel
          key={date}
          date={date}
          tracks={trackList}
          tasks={day.tasks}
          color={color}
          onChanged={day.invalidate}
          onTickConfirmed={tickFor(date)}
          action={
            <FocusTimer
              date={date}
              tracks={trackList}
              tasks={taskList}
              tasksLoaded={!day.tasks.loading && day.tasks.error === null}
              focus={day.focus}
              color={color}
              onLogged={day.invalidate}
            />
          }
        />

        <CheckinForm date={date} checkin={day.checkin} focusMinutes={focusMinutes} onSaved={day.invalidate} />

      </section>
      <DayWon wonAt={wonAt} partnerName={me.partner.nickname} color={color} onDismiss={dismissWin} />
    </>
  );
}
