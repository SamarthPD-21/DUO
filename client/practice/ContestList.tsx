"use client";

import { useState } from "react";
import type { Contest, UserId } from "@/shared/types";
import { api, ApiError } from "@/client/core/api";
import { useCalmMotion } from "@/client/core/motion";
import { useCorrectedMinute } from "./contestClock";
import { ContestRow, type RowError } from "./ContestRow";

/**
 * Upcoming contests, nearest first. The nearest carries a minute countdown on the corrected
 * clock. Joining or leaving only changes DUO's calendar; a join refused because the contest
 * has begun refreshes the list.
 */
export function ContestList({
  contests,
  limit,
  me,
  partnerNickname,
  timeZone,
  skew,
  onChange,
}: {
  contests: Contest[];
  limit: number;
  me: UserId;
  partnerNickname: string;
  timeZone: string;
  /** How far the server clock runs ahead of this device, in ms. */
  skew: number;
  onChange: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<RowError | null>(null);
  const minute = useCorrectedMinute(skew);
  const { reduced } = useCalmMotion();
  const shown = contests.slice(0, limit);
  if (shown.length === 0) return <p className="meta">No upcoming contests.</p>;

  async function togglePlan(c: Contest, targetGoing: boolean) {
    setBusy(c.id);
    setErr(null);
    try {
      await api.setContestPlan(c.id, targetGoing);
      await onChange();
    } catch (e) {
      if (e instanceof ApiError && e.code === "conflict") {
        setErr({ id: c.id, text: "This contest has already started.", targetGoing, retry: false });
        await onChange().catch(() => {});
      } else {
        setErr({ id: c.id, text: "Couldn’t update contest plan. Try again.", targetGoing, retry: true });
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <ul className="space-y-2">
      {shown.map((c, i) => (
        <ContestRow
          key={c.id}
          c={c}
          me={me}
          partner={partnerNickname}
          timeZone={timeZone}
          minute={minute}
          nearest={i === 0}
          busy={busy === c.id}
          err={err?.id === c.id ? err : null}
          reduced={reduced}
          onToggle={(contest, going) => void togglePlan(contest, going)}
        />
      ))}
    </ul>
  );
}
