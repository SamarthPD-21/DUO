"use client";

import { useCallback, useState } from "react";
import { api } from "@/client/core/api";
import { useLive } from "@/client/core/live";
import type { JudgeStats, Practice } from "@/shared/types";

/** A practice day, with how far the server's clock runs ahead of this device when it was read. */
type Snapshot = { practice: Practice; skew: number };

const received = (practice: Practice): Snapshot => ({ practice, skew: practice.me.now - Date.now() });

function withSettings(practice: Practice, judges: JudgeStats[], target?: number): Practice {
  const { id } = practice.me;
  const mine = practice.members[id];
  return {
    ...practice,
    judges,
    members: { ...practice.members, [id]: { ...mine, target: target ?? mine.target } },
  };
}

export function usePracticeData(initial: Practice) {
  const { date } = initial;
  const [first] = useState(() => received(initial));
  const load = useCallback(async (signal: AbortSignal) => received(await api.practice(date, signal)), [date]);
  const { data, stale, refresh, replace } = useLive(first, load);

  /** Shows saved handles and target at once, then reads the rest. */
  async function settingsSaved(judges?: JudgeStats[], target?: number) {
    if (judges) {
      replace((current) => ({ ...current, practice: withSettings(current.practice, judges, target) }));
    }
    await refresh();
  }

  return { data: data.practice, skew: data.skew, stale, refresh, settingsSaved };
}
