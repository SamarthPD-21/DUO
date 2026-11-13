import type { ReactNode } from "react";
import { cn, clampPercent, TEAM_COLOR } from "@/lib/client/theme";

export function ProgressBar({
  value,
  max = 100,
  tone = "team",
  size = "md",
  label,
  className,
}: {
  value: number;
  max?: number;
  tone?: "team" | "samu" | "sansu" | "mint";
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}) {
  const percent = max <= 0 ? 0 : clampPercent((value / max) * 100);
  const tones: Record<string, string> = {
    team: "from-violet-500 via-fuchsia-500 to-rose-400",
    samu: "from-amber-400 to-orange-500",
    sansu: "from-rose-400 to-pink-500",
    mint: "from-emerald-400 to-teal-400",
  };
  const heights: Record<string, string> = {
    sm: "h-1.5",
    md: "h-2.5",
    lg: "h-3.5",
  };

  return (
    <div className={className}>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between text-2xs font-medium uppercase tracking-[0.12em] text-faint">
          <span>{label}</span>
          <span className="tabular-nums text-soft">{percent}%</span>
        </div>
      ) : null}
      <div
        className={cn(
          "w-full overflow-hidden rounded-full bg-white/[0.07]",
          heights[size],
        )}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={label ?? "Progress"}
      >
        <div
          className={cn(
            "h-full rounded-full bg-gradient-to-r transition-[width] duration-500 ease-out",
            tones[tone],
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function Ring({
  progress,
  size = 64,
  stroke = 6,
  color = TEAM_COLOR,
  track = "rgba(255,255,255,0.08)",
  children,
  label,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
  label?: string;
}) {
  const percent = clampPercent(progress);
  const inner = Math.max(0, size - stroke * 2);
  return (
    <div
      className="relative grid shrink-0 place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(${color} ${percent * 3.6}deg, ${track} 0deg)`,
      }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label ?? `${percent}% complete`}
    >
      <div
        className="grid place-items-center rounded-full bg-ink-900 text-center"
        style={{ width: inner, height: inner }}
      >
        {children ?? (
          <span className="font-display text-sm font-bold tabular-nums text-white">
            {percent}%
          </span>
        )}
      </div>
    </div>
  );
}
