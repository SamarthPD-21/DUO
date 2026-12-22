"use client";

import type { UserId } from "@/shared/types";
import { useCalmMotion } from "@/client/core/motion";
import { POMO, breakMinutes, endPomodoro, skipBreak, startBreak } from "./pomodoro";
import { startNextRound, usePomoOffer } from "./pomodoro";
import { primeSound } from "./alerts";
import { HeartPop } from "@/client/ui/Hearts";

/** Between Pomodoro rounds: a break is offered, never started on its own. */
export function PomodoroOffer({
  owner,
  date,
  disabled = false,
  compact = false,
}: {
  owner: UserId;
  date: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const offer = usePomoOffer(owner);
  const { reduced } = useCalmMotion();
  if (!offer) return null;
  const mins = breakMinutes(offer.completed);
  const long = mins === POMO.longBreak;
  const nextRound = offer.completed + 1;
  const btn = compact ? "btn-link" : "btn-ghost";
  const main = compact ? "btn-link" : "btn-primary";
  const text =
    offer.next === "break"
      ? `Round ${offer.completed} done. ${long ? "A long" : "A"} ${mins}-minute break?`
      : `Break over. Round ${nextRound} when you’re ready.`;

  return (
    <div
      data-pomodoro-offer={offer.next}
      className={
        compact ? "flex flex-wrap items-center justify-between gap-2" : "space-y-3 border border-rule p-4"
      }
    >
      <p className="flex items-center text-[0.9375rem] text-ink">
        <span className="font-semibold">{compact ? "Pomodoro" : text}</span>
        {compact ? <span className="meta ml-2">{text}</span> : null}
        {offer.next === "break" ? <HeartPop show reduced={reduced} /> : null}
      </p>
      <div className={compact ? "flex flex-wrap gap-x-3" : "sheet-actions"}>
        {offer.next === "break" ? (
          <>
            <button
              type="button"
              className={main}
              disabled={disabled}
              onClick={() => {
                primeSound();
                startBreak(offer, date);
              }}
            >
              Start break
            </button>
            <button type="button" className={btn} onClick={() => skipBreak(offer)}>
              Skip break
            </button>
          </>
        ) : (
          <button
            type="button"
            className={main}
            disabled={disabled}
            onClick={() => {
              primeSound();
              startNextRound(offer, date);
            }}
          >
            Start round {nextRound}
          </button>
        )}
        <button type="button" className={btn} onClick={endPomodoro}>
          End Pomodoro
        </button>
      </div>
    </div>
  );
}
