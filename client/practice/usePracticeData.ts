"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Practice, JudgeStats } from "@/shared/types";
import { api, isAbort } from "@/client/core/api";

/**
 * Loads the practice page and refreshes it on focus and every minute. Without an explicit
 * date, a refresh after midnight follows the new day. `skew` is how far the server clock runs
 * ahead of this device, measured when each snapshot arrives, so countdowns use corrected time.
 */
export function usePracticeData(initial: Practice, explicitDate: boolean) {
  const [data, setData] = useState(initial);
  const [skew, setSkew] = useState(() => initial.me.now - Date.now());
  const [error, setError] = useState<string | null>(null);
  const reqRef = useRef<AbortController | null>(null);
  const reqId = useRef(0);
  const queryDateRef = useRef(initial.date);

  const refresh = useCallback(async () => {
    reqRef.current?.abort();
    const ac = new AbortController();
    reqRef.current = ac;
    const id = ++reqId.current;
    try {
      let next = await api.practice(queryDateRef.current, ac.signal);
      if (!explicitDate && next.me.today !== queryDateRef.current) {
        queryDateRef.current = next.me.today;
        next = await api.practice(queryDateRef.current, ac.signal);
      }
      if (id !== reqId.current) return;
      setData(next);
      setSkew(next.me.now - Date.now());
      setError(null);
    } catch (e) {
      if (isAbort(e)) return;
      setError("Couldn’t refresh. Showing the last saved data.");
    }
  }, [explicitDate]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const t0 = window.setTimeout(() => void refresh(), 0);
    const tick = window.setInterval(refreshIfVisible, 60000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      reqRef.current?.abort();
    };
  }, [refresh]);

  async function settingsSaved(judges?: JudgeStats[], target?: number) {
    if (judges) {
      reqRef.current?.abort();
      ++reqId.current;
      setData((previous) => {
        const id = previous.me.id;
        const member = previous.members[id];
        return {
          ...previous,
          judges,
          members: { ...previous.members, [id]: { ...member, target: target ?? member.target } },
        };
      });
    }
    await refresh();
  }

  return { data, skew, error, setError, refresh, settingsSaved };
}
