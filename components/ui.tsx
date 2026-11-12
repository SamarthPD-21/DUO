import type { ReactNode } from "react";
import { cn, clampPercent } from "@/lib/client/theme";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden="true" />;
}

export function SectionCard({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return <Tag className={cn("glass p-5 sm:p-6", className)}>{children}</Tag>;
}

export function SectionHeader({
  title,
  hint,
  icon,
  action,
}: {
  title: string;
  hint?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon ? (
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.05] text-violet-300">
            {icon}
          </span>
        ) : null}
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-white">
            {title}
          </h2>
          {hint ? <p className="mt-0.5 text-sm text-muted">{hint}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  emoji,
  title,
  hint,
  action,
  className,
}: {
  emoji: string;
  title: string;
  hint?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-10 text-center",
        className,
      )}
    >
      <span className="text-3xl" aria-hidden="true">
        {emoji}
      </span>
      <div>
        <p className="font-display text-base font-semibold text-white">{title}</p>
        {hint ? <p className="mt-1 max-w-sm text-sm text-muted">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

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
        <div className="mb-1.5 flex items-center justify-between text-[0.7rem] font-medium uppercase tracking-[0.12em] text-white/40">
          <span>{label}</span>
          <span className="tabular-nums text-white/60">{percent}%</span>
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
  color = "#8b5cf6",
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

export function StatPill({
  label,
  value,
  tone = "team",
}: {
  label: string;
  value: string;
  tone?: "team" | "samu" | "sansu" | "mint";
}) {
  const tones: Record<string, string> = {
    team: "border-violet-400/25 bg-violet-500/10 text-violet-200",
    samu: "border-amber-400/25 bg-amber-500/10 text-amber-200",
    sansu: "border-rose-400/25 bg-rose-500/10 text-rose-200",
    mint: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200",
  };
  return (
    <div className={cn("rounded-xl border px-3 py-2", tones[tone])}>
      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] opacity-70">
        {label}
      </p>
      <p className="font-display text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}

export function ErrorNote({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-500/[0.08] px-3.5 py-2.5 text-sm text-rose-200">
      <span>{message}</span>
      {onRetry ? (
        <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  );
}
