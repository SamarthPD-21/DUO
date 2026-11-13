import type { Ref } from "react";
import { cn } from "@/lib/client/theme";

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
