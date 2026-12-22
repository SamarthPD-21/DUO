"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Deadline, Goal, Note, ClassSlot, Week } from "@/shared/types";
import { api, isAbort } from "@/client/core/api";
import { mondayOf } from "@/client/core/dates";
import { DATA_CHANGED_EVENT } from "@/client/core/live";

/**
 * Loads the week and its shared lists, refreshing on focus and every minute. When the day
 * rolls over without an explicit date, the selection follows today (or the page reloads
 * if today is now in another week).
 */
export function useWeekData(initial: Week, selectedDate: string, explicitDate: boolean) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [date, setDate] = useState(selectedDate);
  const [msg, setMsg] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [classes, setClasses] = useState<ClassSlot[]>([]);
  const req = useRef<AbortController | null>(null);
  const reqId = useRef(0);

  const from = data.days[0]?.date ?? mondayOf(selectedDate);

  const refresh = useCallback(async () => {
    req.current?.abort();
    const ac = new AbortController();
    req.current = ac;
    const id = ++reqId.current;
    try {
      const [w, n, g, d, c] = await Promise.all([
        api.week(from, ac.signal),
        api.notes(ac.signal),
        api.goals(ac.signal),
        api.deadlines(ac.signal),
        api.classes(ac.signal),
      ]);
      if (id !== reqId.current) return;
      if (!explicitDate && w.me.today !== data.me.today) {
        if (mondayOf(w.me.today) !== from) {
          router.refresh();
          return;
        }
        setDate(w.me.today);
      }
      setData(w);
      setNotes(n);
      setGoals(g);
      setDeadlines(d);
      setClasses(c);
      setLoaded(true);
      setMsg(null);
    } catch (err) {
      if (!isAbort(err)) setMsg("Couldn’t refresh. Showing the last saved data.");
    }
  }, [from, explicitDate, data.me.today, router]);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onChanged = () => void refresh();
    const t = window.setTimeout(onChanged, 0);
    const tick = window.setInterval(refreshIfVisible, 60000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    window.addEventListener(DATA_CHANGED_EVENT, onChanged);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      window.removeEventListener(DATA_CHANGED_EVENT, onChanged);
      req.current?.abort();
    };
  }, [refresh]);

  return { data, from, date, setDate, msg, setMsg, loaded, notes, goals, deadlines, classes, refresh };
}
