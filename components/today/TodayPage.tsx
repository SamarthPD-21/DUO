"use client";

import { LayoutGroup } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { todayISO } from "@/lib/client/date";
import { useApi } from "@/lib/client/hooks/useApi";
import { useDayCelebration } from "@/lib/client/hooks/useDayCelebration";
import { useDayData } from "@/lib/client/hooks/useDayData";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/client/hooks/useMediaQuery";
import { useMe } from "@/lib/client/hooks/useMe";
import { cn, MEMBERS } from "@/lib/client/theme";
import type { Track } from "@/lib/types";
import { panelId, TabList, tabId } from "@/components/ui/Tabs";
import { DayDataProvider } from "./DayDataContext";
import { DayHero } from "./DayHero";
import { DayWon } from "./DayWon";
import { DayGoalsPanel } from "./goals/DayGoalsPanel";
import TasksPanel from "./tasks/TasksPanel";
import FocusTimer from "./focus/FocusTimer";
import CheckinForm from "./CheckinForm";

/** The daily DSA target counts as bricks: one per problem, filled by solves up to the target. */
function dsaBricks(today: { dsaSolved: number; dsaTarget: number } | undefined) {
  if (!today) return { done: 0, total: 0 };
  const total = Math.max(0, today.dsaTarget);
  return { done: Math.min(Math.max(0, today.dsaSolved), total), total };
}

const PANES = [
  { key: "plan", label: "Plan" },
  { key: "focus", label: "Focus" },
  { key: "evening", label: "Evening" },
] as const;
type Pane = (typeof PANES)[number]["key"];

export default function TodayPage() {
  const me = useMe();
  const [date, setDate] = useState(() => todayISO());
  const [pane, setPane] = useState<Pane>("plan");
  const [confirmed, setConfirmed] = useState(0);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const currentDate = useRef(date);
  useEffect(() => {
    currentDate.current = date;
  }, [date]);
  const day = useDayData(date);
  const tracks = useApi<Track[]>("tracks", () => api.getTracks());

  const trackList = useMemo(() => tracks.data ?? [], [tracks.data]);
  const taskList = useMemo(() => day.tasks.data ?? [], [day.tasks.data]);
  const plans = day.plans.data;
  const ownGoals = useMemo(() => plans?.[me.id].goals ?? [], [plans, me.id]);

  // Problems can only be solved up to today, so a future day's wall holds only what was planned for it.
  const members = date <= todayISO() ? day.dashboard.data?.members : undefined;
  const ownDsa = dsaBricks(members?.[me.id].today);
  const partnerToday = members?.[me.partner.id].today;
  const partnerDsa = dsaBricks(partnerToday);
  const mine = {
    done: taskList.filter((task) => task.done).length + ownGoals.filter((goal) => goal.done).length + ownDsa.done,
    total: taskList.length + ownGoals.length + ownDsa.total,
  };
  const partnerGoals = plans?.[me.partner.id].goals ?? [];
  const partner = {
    done: (partnerToday?.tasksDone ?? 0) + partnerGoals.filter((goal) => goal.done).length + partnerDsa.done,
    total: (partnerToday?.tasksTotal ?? 0) + partnerGoals.length + partnerDsa.total,
  };
  // The dashboard carries the DSA bricks, so the wall only counts as ready once it has loaded too.
  const ready = day.tasks.data !== null && plans !== null && (day.dashboard.data !== null || day.dashboard.error !== null);

  const { wonAt, dismissWin } = useDayCelebration({
    userId: me.id, date, done: mine.done, total: mine.total, confirmed,
  });
  const onTickConfirmed = useCallback(() => setConfirmed((count) => count + 1), []);

  const { setData: setPlans, reload: reloadPlans } = day.plans;
  const saveMission = useCallback(
    async (mission: string) => {
      const forDate = date;
      await api.setMission(forDate, mission);
      if (currentDate.current !== forDate) return;
      setPlans((previous) =>
        previous ? { ...previous, [me.id]: { ...previous[me.id], mission } } : previous,
      );
    },
    [date, me.id, setPlans],
  );

  // Below lg the sections are tabs; at lg and up they are all visible, so they are plain regions.
  const paneProps = (key: Pane) =>
    desktop ? {} : { id: panelId("today", key), role: "tabpanel", "aria-labelledby": tabId("today", key) };
  const hidden = (key: Pane) => (!desktop && pane !== key ? "hidden" : false);

  return (
    <DayDataProvider date={date} tracks={trackList} tasks={taskList} day={day} onTickConfirmed={onTickConfirmed}>
      <div className="min-w-0 space-y-8">
        <DayHero
          me={me}
          date={date}
          onDateChange={setDate}
          mission={plans?.[me.id].mission ?? ""}
          onSaveMission={saveMission}
          mine={mine}
          partner={partner}
          partnerMission={plans?.[me.partner.id].mission ?? ""}
          ready={ready}
          dsa={members ? { solved: members[me.id].today.dsaSolved, target: members[me.id].today.dsaTarget } : null}
        />

        {!desktop ? (
          <LayoutGroup id="today-panes">
            <TabList
              label="Today sections"
              prefix="today"
              items={PANES}
              value={pane}
              onChange={setPane}
              className="sticky top-14 z-30 -mx-4 bg-night/95 px-4 backdrop-blur-md lg:hidden"
            />
          </LayoutGroup>
        ) : null}

        <div className="grid min-w-0 grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <div {...paneProps("plan")} className={cn("min-w-0 space-y-10 lg:col-span-7 lg:block", hidden("plan"))}>
            {plans ? (
              <DayGoalsPanel
                me={me}
                date={date}
                goals={ownGoals}
                setPlans={setPlans}
                reload={reloadPlans}
                onChanged={day.invalidate}
                onTickConfirmed={onTickConfirmed}
              />
            ) : null}
            <TasksPanel />
          </div>

          <div className="min-w-0 space-y-10 lg:col-span-5">
            <div {...paneProps("focus")} className={cn("lg:block", hidden("focus"))}>
              <FocusTimer
                date={date}
                tracks={trackList}
                tasks={taskList}
                tasksLoaded={!day.tasks.loading && day.tasks.error === null}
                focus={day.focus}
                onLogged={day.invalidate}
              />
            </div>
            <div {...paneProps("evening")} className={cn("lg:block", hidden("evening"))}>
              <CheckinForm date={date} checkin={day.checkin} onSaved={day.invalidate} />
            </div>
          </div>
        </div>
      </div>
      <DayWon
        wonAt={wonAt}
        partnerName={me.partner.nickname}
        color={MEMBERS[me.id].accent}
        onDismiss={dismissWin}
      />
    </DayDataProvider>
  );
}
