"use client";

import { useCallback, useState } from "react";
import { ChatPreview } from "@/client/chat/ChatPreview";
import { ChatSheet } from "@/client/chat/ChatSheet";
import { api } from "@/client/core/api";
import { zoneClock } from "@/client/core/dates";
import { useLive } from "@/client/core/live";
import { useNow } from "@/client/core/useNow";
import { FocusSheet } from "@/client/timer/FocusSheet";
import { StaleNotice } from "@/client/ui/StaleNotice";
import type { Day } from "@/shared/types";
import { CheckinSheet } from "./CheckinSheet";
import type { Notice } from "./flags";
import { IntentionSection } from "./IntentionSection";
import { MyList } from "./MyList";
import { OurWeek } from "./OurWeek";
import { PartnerSheet } from "./PartnerSheet";
import { TodayHeader } from "./TodayHeader";
import { TodaySummary } from "./TodaySummary";
import { TodayWall } from "./TodayWall";
import { useFlourish } from "./useFlourish";

/** Often enough that a note from the other person shows up while the page is open. */
const REFRESH_MS = 20_000;
const EVENING = "18:00";

/*
 * One column on phones, ordered: date, our day, my list, our week. On wide screens the same parts become
 * two columns, with everything shared on the right.
 */
const PAGE =
  "flex flex-col gap-5 min-[1180px]:grid min-[1180px]:grid-cols-[minmax(0,560px)_minmax(0,368px)] min-[1180px]:gap-x-8";
const COLUMN = "contents min-[1180px]:flex min-[1180px]:min-w-0 min-[1180px]:flex-col min-[1180px]:gap-5";

type OpenSheet = "partner" | "chat" | "checkin" | "focus" | null;

export function TodayPage({ initialDay }: { initialDay: Day }) {
  const { date } = initialDay;
  const load = useCallback((signal: AbortSignal) => api.day(date, signal), [date]);
  const { data: day, stale, refresh } = useLive(initialDay, load, { every: REFRESH_MS });
  const { flourish, onTick, cancel } = useFlourish(day);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editingIntention, setEditingIntention] = useState(false);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const clock = zoneClock(useNow(60_000), day.me.timeZone).time;

  const { today } = day.me;
  const isFuture = date > today;
  const offerCheckin = !isFuture && (date < today || clock >= EVENING || day.checkin !== null);
  const closeSheet = () => {
    setSheet(null);
    void refresh();
  };

  return (
    <div className={PAGE}>
      <div className={COLUMN}>
        <TodayHeader
          day={day}
          ink={flourish?.kind === "ink" ? flourish.seq : null}
          onIntention={() => setEditingIntention(true)}
          onCheckin={() => setSheet("checkin")}
        />
        <div className="order-3 space-y-5 min-[1180px]:order-none">
          <IntentionSection
            date={date}
            mission={day.members[day.me.id].mission}
            editing={editingIntention}
            setEditing={setEditingIntention}
            onSaved={refresh}
            notify={setNotice}
          />
          <TodaySummary day={day} />
          <MyList
            day={day}
            refresh={refresh}
            notify={setNotice}
            onTick={onTick}
            onReopen={cancel}
            onFocus={() => setSheet("focus")}
          />
          {notice ? (
            <p
              role={notice.kind === "err" ? "alert" : "status"}
              className={notice.kind === "err" ? "error-text" : "meta text-pine"}
            >
              {notice.text}
            </p>
          ) : null}
          <StaleNotice stale={stale} onRetry={refresh} />
          {offerCheckin ? (
            <button type="button" className="btn-ghost w-full" onClick={() => setSheet("checkin")}>
              {day.checkin ? "View check-in" : "Check in"}
            </button>
          ) : null}
        </div>
      </div>

      <div className={COLUMN}>
        <div className="raised order-2 min-[1180px]:order-none">
          <TodayWall
            day={day}
            flourish={flourish}
            onPartner={() => setSheet("partner")}
            onFirst={() => document.getElementById("new-task")?.focus()}
            onRefresh={refresh}
          />
          <ChatPreview
            me={day.me}
            last={day.lastCheer}
            unread={day.unread}
            onOpen={() => setSheet("chat")}
            onSent={refresh}
          />
        </div>
        <div className="order-4 min-[1180px]:order-none">
          <OurWeek key={today} work={day.work} />
        </div>
      </div>

      <PartnerSheet day={day} open={sheet === "partner"} onClose={() => setSheet(null)} />
      <ChatSheet me={day.me} open={sheet === "chat"} onClose={closeSheet} />
      <CheckinSheet day={day} open={sheet === "checkin"} onClose={closeSheet} />
      <FocusSheet day={day} open={sheet === "focus"} onClose={closeSheet} />
    </div>
  );
}
