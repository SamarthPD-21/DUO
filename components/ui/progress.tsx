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
    team: "bg-team",
    samu: "bg-samu",
    sansu: "bg-sansu",
    mint: "bg-team",
  };
  const heights: Record<string, string> = {
    sm: "h-1.5",
    md: "h-2.5",
    lg: "h-3.5",
  };

  return (
    <div className={className}>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between text-xs text-faint">
          <span>{label}</span>
          <span className="tabular-nums text-soft">{percent}%</span>
        </div>
      ) : null}
      <div
        className={cn(
          "w-full overflow-hidden rounded-full bg-ink-700",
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
            "h-full rounded-full transition-[width] duration-500 ease-out",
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
  track = "#232838",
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
        className="grid place-items-center rounded-full bg-night text-center"
        style={{ width: inner, height: inner }}
      >
        {children ?? (
          <span className="font-display text-sm font-bold tabular-nums text-chalk">
            {percent}%
          </span>
        )}
      </div>
    </div>
  );
}
