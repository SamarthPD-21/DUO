import { displayNow, remainingNow, type TimerState } from "./timerState";

export type TimerKind = "countdown" | "stopwatch" | "pomodoro" | "break";

/** A stopwatch ring fills once per lap. */
export const LAP_SEC = 25 * 60;

export type TimerView = {
  kind: TimerKind;
  /** Seconds shown: elapsed for a stopwatch, remaining otherwise. */
  shown: number;
  remaining: number;
  /** Ring fill, 0 to 1. */
  progress: number;
  lap: number;
  aria: string;
};

export function timerKind(t: TimerState): TimerKind {
  if (t.pomo) return t.pomo.phase === "break" ? "break" : "pomodoro";
  return t.mode === "countup" ? "stopwatch" : "countdown";
}

function spoken(sec: number, suffix: string): string {
  return `${Math.floor(sec / 60)} minutes ${sec % 60} seconds ${suffix}`;
}

export function timerView(t: TimerState, now: number): TimerView {
  const kind = timerKind(t);
  const remaining = remainingNow(t, now);
  if (kind === "stopwatch") {
    const shown = displayNow(t, now);
    return {
      kind,
      shown,
      remaining,
      progress: (shown % LAP_SEC) / LAP_SEC,
      lap: Math.floor(shown / LAP_SEC) + 1,
      aria: spoken(shown, "elapsed"),
    };
  }
  const progress = t.durationSec > 0 ? Math.min(1, remaining / t.durationSec) : 0;
  return { kind, shown: remaining, remaining, progress, lap: 0, aria: spoken(remaining, "remaining") };
}

/** The short name of what is running, for the banner and the ring. */
export function modeLabel(t: TimerState): string {
  const kind = timerKind(t);
  if (kind === "stopwatch") return "Stopwatch";
  if (kind === "pomodoro") return `Pomodoro · round ${t.pomo?.round ?? 1}`;
  if (kind === "break") return t.durationSec >= 15 * 60 ? "Long break" : "Break";
  return "Focus";
}
