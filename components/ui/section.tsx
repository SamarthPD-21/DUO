import type { ReactNode } from "react";
import { cn } from "@/lib/client/theme";

export function SectionCard({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return <Tag className={cn("surface p-5 sm:p-6", className)}>{children}</Tag>;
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
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-soft">
            {icon}
          </span>
        ) : null}
        <div>
          <h2 className="font-display text-lg font-semibold text-chalk">
            {title}
          </h2>
          {hint ? <p className="mt-0.5 text-sm text-muted">{hint}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}
