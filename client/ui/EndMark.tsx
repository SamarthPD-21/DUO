import { cn } from "@/client/core/cn";
import type { UserId } from "@/shared/types";

/** A square for Samu and a circle for Sansu, so who is who never depends on colour alone. */
export function EndMark({ who, className = "h-2 w-2" }: { who: UserId; className?: string }) {
  const shape = who === "samu" ? "rounded-[2px] bg-samu" : "rounded-full bg-sansu";
  return <span aria-hidden="true" className={cn("inline-block shrink-0", shape, className)} />;
}
