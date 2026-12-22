"use client";

import type { UserId } from "@/shared/types";
import { cn } from "@/client/core/cn";

const R = 44;
const C = 2 * Math.PI * R;

/**
 * A progress ring in the owner's colour. Purely decorative: the time it shows is
 * always said in text beside or inside it. A soft glow breathes behind it while
 * the timer runs, never while paused or under reduced motion.
 */
export function TimerRing({
  owner,
  progress,
  running,
  reduced,
  thin = false,
  className,
  children,
}: {
  owner: UserId;
  progress: number;
  running: boolean;
  reduced: boolean;
  thin?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const colour = `var(--color-${owner})`;
  const fill = Math.min(1, Math.max(0, progress));
  const glow = running && !reduced;
  return (
    <div
      className={cn("relative grid place-items-center", className)}
      data-timer-ring={running ? "running" : "paused"}
      data-reduced-motion={reduced ? "true" : "false"}
    >
      {glow ? (
        <span
          aria-hidden="true"
          data-timer-glow=""
          className="timer-glow pointer-events-none absolute inset-[6%] rounded-full"
          style={{ background: `radial-gradient(circle, ${colour} 0%, transparent 70%)` }}
        />
      ) : null}
      <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--color-rule)" strokeWidth={thin ? 10 : 5} />
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          stroke={colour}
          strokeWidth={thin ? 10 : 5}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - fill)}
          style={{ transition: reduced ? "none" : "stroke-dashoffset 0.9s linear" }}
        />
      </svg>
      {children ? <div className="relative text-center">{children}</div> : null}
    </div>
  );
}
