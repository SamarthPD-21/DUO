"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { UserId } from "@/shared/types";
import { readStored, writeStored } from "@/client/core/storage";
import { TIMER_CHANGE_EVENT, type TimerState } from "./timerState";
import { discardTimer, saveTimerFocus, startTimer } from "./focusTimer";

/**
 * Pomodoro on top of the one focus timer: each focus round is an ordinary timer
 * saved through the usual save flow. Between rounds this tab keeps a small offer
 * (take a break, or start the next round); nothing is started on its own.
 */

export const POMO = { focus: 25, shortBreak: 5, longBreak: 15, rounds: 4 } as const;

export type PomoOffer = {
  owner: UserId;
  /** Focus rounds finished so far in this run. */
  completed: number;
  next: "break" | "focus";
  trackId: number | null;
  taskId: number | null;
};

const KEY = "duo.pomodoro.v1";

export function breakMinutes(completed: number): number {
  return completed > 0 && completed % POMO.rounds === 0 ? POMO.longBreak : POMO.shortBreak;
}

/** The round's place in a set of four, for the round counter. */
export function roundInSet(round: number): number {
  return ((Math.max(1, round) - 1) % POMO.rounds) + 1;
}

function nullableNumber(v: unknown): number | null | undefined {
  return v === null || typeof v === "number" ? v : undefined;
}

function parse(raw: string | null, owner: UserId): PomoOffer | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== "object") return null;
    const o = v as Record<string, unknown>;
    const trackId = nullableNumber(o.trackId);
    const taskId = nullableNumber(o.taskId);
    if (o.owner !== owner || typeof o.completed !== "number") return null;
    if (trackId === undefined || taskId === undefined) return null;
    if (o.next !== "break" && o.next !== "focus") return null;
    return { owner, completed: Math.max(0, Math.floor(o.completed)), next: o.next, trackId, taskId };
  } catch {
    return null;
  }
}

function setOffer(offer: PomoOffer | null) {
  writeStored(KEY, offer ? JSON.stringify(offer) : null);
  window.dispatchEvent(new Event(TIMER_CHANGE_EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(TIMER_CHANGE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(TIMER_CHANGE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function usePomoOffer(owner: UserId): PomoOffer | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => readStored(KEY),
    () => null,
  );
  return useMemo(() => parse(raw, owner), [raw, owner]);
}

type Start = { owner: UserId; date: string; trackId: number | null; taskId: number | null };

function startRound(input: Start, round: number): boolean {
  return startTimer({ ...input, minutes: POMO.focus, pomo: { phase: "focus", round } });
}

/** A fresh run from round one. */
export function startPomodoro(input: Start): boolean {
  setOffer(null);
  return startRound(input, 1);
}

export function startNextRound(offer: PomoOffer, date: string): boolean {
  const { owner, trackId, taskId } = offer;
  return startRound({ owner, date, trackId, taskId }, offer.completed + 1);
}

export function startBreak(offer: PomoOffer, date: string): boolean {
  setOffer({ ...offer, next: "focus" });
  const started = startTimer({
    owner: offer.owner,
    date,
    trackId: null,
    taskId: null,
    minutes: breakMinutes(offer.completed),
    pomo: { phase: "break", round: offer.completed },
  });
  if (!started) setOffer(offer);
  return started;
}

export function skipBreak(offer: PomoOffer) {
  setOffer({ ...offer, next: "focus" });
}

export function endPomodoro() {
  setOffer(null);
}

/** Ends a break early. Nothing is lost: a break is never saved. */
export function endBreak(): boolean {
  return discardTimer();
}

/** A focus round reached zero: offer a break, then save the round the usual way. */
export function completeRound(timer: TimerState): Promise<boolean> {
  const round = timer.pomo?.round ?? 1;
  setOffer({
    owner: timer.owner,
    completed: round,
    next: "break",
    trackId: timer.trackId,
    taskId: timer.taskId,
  });
  return saveTimerFocus();
}
