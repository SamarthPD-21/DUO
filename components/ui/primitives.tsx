import type { ReactNode, Ref } from "react";
import { cn, clampPercent, hexToRgba, TEAM_COLOR } from "@/lib/client/theme";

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

type Tone = "team" | "samu" | "sansu" | "mint";

const TONE_TEXT: Record<Tone, string> = {
  team: "text-team-text",
  samu: "text-samu-text",
  sansu: "text-sansu-text",
  mint: "text-emerald-300",
};

export function StatTile({
  label,
  value,
  hint,
  tone = "team",
  size = "md",
  testId,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  size?: "sm" | "md";
  testId?: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-3">
      <p className="text-3xs font-semibold uppercase tracking-[0.14em] text-faint">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-display font-bold tabular-nums",
          size === "sm" ? "text-base" : "text-xl",
          TONE_TEXT[tone],
        )}
        data-testid={testId}
      >
        {value}
      </p>
      {hint ? <p className="text-3xs text-faint">{hint}</p> : null}
    </div>
  );
}

export function Badge({
  children,
  color,
  className,
}: {
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={cn("badge", className)}
      style={
        color
          ? { backgroundColor: hexToRgba(color, 0.12), color }
          : undefined
      }
    >
      {children}
    </span>
  );
}

export function GroupHeader({
  emoji,
  label,
  count,
  color,
  as: Tag = "h3",
}: {
  emoji: string;
  label: string;
  count?: string;
  color?: string | null;
  as?: "h2" | "h3";
}) {
  const accent = color ?? TEAM_COLOR;
  return (
    <div className="mb-3 flex items-center gap-2">
      <span
        className="grid size-8 place-items-center rounded-lg border text-sm"
        style={{
          borderColor: hexToRgba(accent, 0.25),
          backgroundColor: hexToRgba(accent, 0.1),
        }}
        aria-hidden="true"
      >
        {emoji}
      </span>
      <Tag className="font-display text-base font-semibold text-white">
        {label}
      </Tag>
      {count ? (
        <span className="text-2xs tabular-nums text-faint">{count}</span>
      ) : null}
      <span className="h-px flex-1 bg-white/[0.06]" aria-hidden="true" />
    </div>
  );
}

export function StatusNote({
  message,
  tone = "success",
}: {
  message: string;
  tone?: "success" | "info";
}) {
  const styles =
    tone === "success"
      ? "border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-200"
      : "border-white/10 bg-white/[0.04] text-soft";
  return (
    <p
      role="status"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium",
        styles,
      )}
    >
      {message}
    </p>
  );
}

export function ErrorNote({
  message,
  onRetry,
  onDismiss,
}: {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-500/[0.08] px-3.5 py-2.5 text-sm text-rose-200"
    >
      <span>{message}</span>
      {onRetry ? (
        <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={onRetry}>
          Retry
        </button>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          className="btn-ghost px-2.5 py-1 text-xs"
          onClick={onDismiss}
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}

export function IconButton({
  label,
  children,
  tone = "default",
  className,
  ref,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  tone?: "default" | "danger";
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      className={cn(
        "btn-icon size-8",
        tone === "danger" &&
          "hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-300",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

