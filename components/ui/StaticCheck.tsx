import { CheckIcon } from "@/components/icons";
import { cn } from "@/lib/client/theme";

/** A read-only tick for someone else's items. Pair it with text that states done or not done. */
export function StaticCheck({ done, color }: { done: boolean; color: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[6px] border-2",
        done ? "border-transparent text-night" : "border-line-control",
      )}
      style={done ? { backgroundColor: color } : undefined}
    >
      {done ? <CheckIcon size={13} strokeWidth={3.2} /> : null}
    </span>
  );
}
