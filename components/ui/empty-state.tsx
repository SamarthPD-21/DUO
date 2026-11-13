import type { ReactNode } from "react";
import { cn } from "@/lib/client/theme";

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
