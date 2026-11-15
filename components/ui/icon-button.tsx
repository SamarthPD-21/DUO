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
        "btn-icon",
        tone === "danger" && "hover:bg-danger/10 hover:text-danger",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
