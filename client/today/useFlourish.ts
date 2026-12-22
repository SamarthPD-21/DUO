"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Day } from "@/shared/types";
import { useCalmMotion } from "@/client/core/motion";
import { flagKey } from "@/client/timer/timerState";
import { readFlag, writeFlag } from "./flags";
import { bothWon, lastFilledBrick, memberWon, wallRow } from "./bricks";

/**
 * The single flourish for one confirmed change. Meet halfway outranks Day won,
 * then First ink, then Lay a brick; everything else renders in its final state.
 */
export type Flourish =
  | { kind: "meet"; seq: number }
  | { kind: "won"; seq: number }
  | { kind: "ink"; seq: number }
  | { kind: "brick"; seq: number; index: number };

/** A completion the server confirmed, waiting for the snapshot that includes it. */
export type ConfirmedTick = { taskId: number; drawMark: boolean };

/** A tick older than this never decorates a later refresh. */
const FRESH_MS = 8000;
/** How long each flourish stays mounted; the joint text rests 3s after the heart forms. */
const HOLD_MS: Record<Flourish["kind"], number> = { meet: 3720, won: 900, ink: 700, brick: 700 };

let seqCounter = 0;

function pick(prev: Day | null, day: Day, tick: (ConfirmedTick & { at: number }) | null): Flourish | null {
  const me = day.me.id;
  const bothKey = flagKey(me, `both.${day.date}`);
  if (bothWon(day) && !readFlag(bothKey)) {
    writeFlag(bothKey);
    return { kind: "meet", seq: ++seqCounter };
  }
  if (!tick) return null;
  const wonKey = flagKey(me, `won.${day.date}`);
  const wasWon = prev ? memberWon(prev, me) : false;
  if (memberWon(day, me) && !wasWon && !readFlag(wonKey)) {
    writeFlag(wonKey);
    return { kind: "won", seq: ++seqCounter };
  }
  if (tick.drawMark) return { kind: "ink", seq: ++seqCounter };
  const index = lastFilledBrick(wallRow(day.members[me].tasks));
  return index >= 0 ? { kind: "brick", seq: ++seqCounter, index } : null;
}

/**
 * Compares confirmed snapshots for the same viewer and date. Only today
 * decorates; first paint may only catch up on the both-done moment. Undo,
 * a reduced-motion change and unmounting cancel anything pending.
 */
export function useFlourish(day: Day) {
  const { reduced } = useCalmMotion();
  const [flourish, setFlourish] = useState<Flourish | null>(null);
  const pending = useRef<(ConfirmedTick & { at: number }) | null>(null);
  const prevDay = useRef<Day | null>(null);

  useEffect(() => {
    const prev = prevDay.current;
    prevDay.current = day;
    if (day.date !== day.me.today) return;
    let tick = pending.current;
    if (tick && Date.now() - tick.at > FRESH_MS) {
      pending.current = null;
      tick = null;
    }
    const tickId = tick?.taskId;
    const confirmed = day.members[day.me.id].tasks.some((t) => t.id === tickId && t.done);
    if (tick && !confirmed) tick = null;
    else if (tick) pending.current = null;
    const next = pick(prev, day, tick);
    // Not cleared on re-run: the flag is already written, so the moment must still land once.
    if (next) window.setTimeout(() => setFlourish(next), 0);
  }, [day]);

  useEffect(() => {
    if (!flourish) return;
    const done = () => setFlourish((cur) => (cur?.seq === flourish.seq ? null : cur));
    const t = window.setTimeout(done, HOLD_MS[flourish.kind]);
    return () => window.clearTimeout(t);
  }, [flourish]);

  const lastReduced = useRef(reduced);
  useEffect(() => {
    if (lastReduced.current === reduced) return;
    lastReduced.current = reduced;
    pending.current = null;
    const t = window.setTimeout(() => setFlourish((cur) => (cur?.kind === "meet" ? cur : null)), 0);
    return () => window.clearTimeout(t);
  }, [reduced]);

  const onTick = useCallback((tick: ConfirmedTick) => {
    pending.current = { ...tick, at: Date.now() };
  }, []);

  const cancel = useCallback(() => {
    pending.current = null;
    setFlourish((cur) => (cur?.kind === "meet" ? cur : null));
  }, []);

  return { flourish, onTick, cancel };
}
