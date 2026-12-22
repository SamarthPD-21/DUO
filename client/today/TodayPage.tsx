"use client";

import { useCallback, useState } from "react";
import type { Day } from "@/shared/types";
import { api } from "@/client/core/api";
import { useLiveResource } from "@/client/core/live";
import { useNow } from "@/client/core/useNow";
import { zoneClock } from "@/client/core/dates";
import { useFocusTimer } from "@/client/timer/focusTimer";
import { TodayHeader } from "./TodayHeader";
import { TodaySummary, extraContests } from "./TodaySummary";
import { TodayWall } from "./TodayWall";
import { IntentionSection } from "./IntentionSection";
import { MyList } from "./MyList";
import { FocusSheet } from "@/client/timer/FocusSheet";
import { OurWeek } from "./OurWeek";
import { HomeChat } from "@/client/chat/ChatSheet";
import { PartnerSheet } from "./PartnerSheet";
import { CheckinSheet } from "./CheckinSheet";
import { dueOn } from "./agenda";
import { useFlourish } from "./useFlourish";
import type { Notice } from "./flags";

function focusEntry() {
  document.getElementById("new-task")?.focus();
}

export function TodayPage({ initialDay }: { initialDay: Day }) {
  const date = initialDay.date;
  const load = useCallback((signal: AbortSignal) => api.day(date, signal), [date]);
  const { data: day, stale, refresh } = useLiveResource(initialDay, load);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editingIntention, setEditingIntention] = useState(false);
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const { flourish, onTick, cancel } = useFlourish(day);
  const timer = useFocusTimer(day.me.id);
  const now = useNow(60000);
  const graphDate = day.work[day.work.length - 1]?.date ?? day.me.today;

  const isToday = date === day.me.today;
  const isFuture = date > day.me.today;
  const canCheckin = !isFuture;
  const hour = Number(zoneClock(now, day.me.timeZone).time.slice(0, 2));
  const showCheckinShortcut = canCheckin && (!isToday || hour >= 18 || Boolean(day.checkin));
  const mine = day.members[day.me.id];
  const contestsBelow = extraContests(day, now).length > 0;
  const crowded = dueOn(day).length > 0 || contestsBelow || Boolean(mine.mission) || timer.timer !== null;
  const refreshQuietly = useCallback(async () => {
    await refresh();
  }, [refresh]);

  return (
    <div
      className={
        "flex flex-col gap-4 min-[1180px]:grid min-[1180px]:grid-cols-[minmax(0,560px)_minmax(0,368px)] " +
        "min-[1180px]:items-start min-[1180px]:gap-x-8"
      }
    >
      <div className="min-w-0 space-y-4">
        <div>
          <TodayHeader
            owner={day.me.id}
            date={date}
            today={day.me.today}
            marked={day.marked}
            inkSeq={flourish?.kind === "ink" ? flourish.seq : null}
            hasMission={Boolean(mine.mission)}
            canCheckin={canCheckin}
            onIntention={() => setEditingIntention(true)}
            onCheckin={() => setCheckinOpen(true)}
            onChat={() => setChatOpen(true)}
            unread={day.unread}
            partnerName={day.me.partner.nickname}
          />
        </div>

        <div className="empty:hidden">
          <TodaySummary day={day} contestsHere={!crowded} />
        </div>

        <div className="empty:hidden">
          <IntentionSection
            date={date}
            mission={mine.mission}
            editing={editingIntention}
            setEditing={setEditingIntention}
            onSaved={refresh}
            notify={setNotice}
          />
        </div>

        <div>
          <MyList
            day={day}
            refresh={refresh}
            notify={setNotice}
            onTick={onTick}
            onReopen={cancel}
            onFocus={() => setFocusOpen(true)}
          />
        </div>

        <div className="min-[1180px]:hidden">
          <a
            href="#our-week"
            className="btn-link"
            onClick={(event) => {
              const target = document.getElementById("our-week");
              if (!target) return;
              event.preventDefault();
              target.scrollIntoView({ block: "start" });
              const heading = target.querySelector<HTMLElement>("h2");
              heading?.focus({ preventScroll: true });
            }}
          >
            Our week ↓
          </a>
        </div>

        <div className="space-y-3 empty:hidden">
          {showCheckinShortcut ? (
            <button type="button" className="btn-ghost" onClick={() => setCheckinOpen(true)}>
              {day.checkin ? "View check-in" : "Check in"}
            </button>
          ) : isFuture ? (
            <p className="meta">Planning only for future days.</p>
          ) : null}

          {notice ? (
            <p
              role={notice.kind === "err" ? "alert" : "status"}
              className={notice.kind === "err" ? "error-text" : "meta text-pine"}
            >
              {notice.text}
            </p>
          ) : null}
          {stale ? (
            <p role="status" className="meta">
              Couldn’t refresh. Showing the last saved data.{" "}
              <button type="button" className="btn-link" onClick={() => void refresh()}>
                Try again
              </button>
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-4">
        <TodayWall
          day={day}
          flourish={flourish}
          onPartner={() => setPartnerOpen(true)}
          onFirst={focusEntry}
          onRefresh={refreshQuietly}
        />
        {day.work.length === 7 ? (
          <OurWeek key={graphDate} work={day.work} browsingAnotherDate={date !== day.me.today} />
        ) : (
          <section id="our-week" className="scroll-mt-20 space-y-2 pt-6" aria-labelledby="our-week-missing">
            <hr className="rule" />
            <h2
              id="our-week-missing"
              tabIndex={-1}
              className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink"
            >
              Our week
            </h2>
            <p className="meta">Week unavailable.</p>
            <button type="button" className="btn-link" onClick={() => void refresh()}>
              Try again
            </button>
          </section>
        )}
      </div>

      <PartnerSheet day={day} open={partnerOpen} onClose={() => setPartnerOpen(false)} />
      <HomeChat
        key={day.me.id}
        me={day.me}
        open={chatOpen}
        onClose={() => {
          setChatOpen(false);
          void refresh();
        }}
      />
      <CheckinSheet
        day={day}
        open={checkinOpen}
        onClose={() => {
          setCheckinOpen(false);
          void refresh();
        }}
      />
      <FocusSheet
        day={day}
        open={focusOpen}
        onClose={() => {
          setFocusOpen(false);
          void refresh();
        }}
      />
    </div>
  );
}
