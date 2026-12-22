"use client";

import { Chevron } from "./WeekArt";

/** A collapsible Week section with a count, an optional preview and an add action. */
export function Disclosure({
  title,
  count,
  hint,
  actionLabel,
  onAction,
  children,
}: {
  title: string;
  count?: number;
  hint?: React.ReactNode;
  actionLabel: string;
  onAction: () => void;
  children: React.ReactNode;
}) {
  return (
    <details className="group">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-2">
        <span className="min-w-0">
          <span className="block text-[1.125rem] leading-6 font-semibold text-ink">
            {title}
            {typeof count === "number" && count > 0 ? ` (${count})` : ""}
          </span>
          {hint ? <span className="meta block">{hint}</span> : null}
        </span>
        <Chevron className="shrink-0 text-graphite transition-transform group-open:rotate-90" />
      </summary>
      <div className="mt-2 mb-2 space-y-3">
        <button type="button" className="btn-ghost" onClick={onAction}>
          {actionLabel}
        </button>
        {children}
      </div>
    </details>
  );
}
