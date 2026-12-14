import Link from "next/link";
import { whoTone } from "@/lib/client/theme";
import type { Deadline } from "@/lib/types";

export function DeadlineMiniList({ deadlines }: { deadlines: Deadline[] }) {
  return (
    <section aria-labelledby="deadlines-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="deadlines-heading" className="font-display text-lg font-semibold">Coming up</h2>
        <Link href="/plan#deadlines" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-chalk">
          All deadlines
        </Link>
      </div>

      {deadlines.length === 0 ? (
        <p className="mt-2 border-y border-line py-6 text-sm text-faint">No deadlines in sight. Use the quiet to get ahead.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {deadlines.map((deadline) => {
            const tone = whoTone(deadline.who);
            return (
              <li key={deadline.id} className="flex items-center gap-4 py-3">
                <p className="w-12 shrink-0 text-right">
                  <span className="tabular block font-display text-2xl leading-none font-bold text-chalk">
                    {deadline.daysLeft}
                  </span>
                  <span className="text-xs text-faint">{deadline.daysLeft === 1 ? "day" : "days"}</span>
                </p>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-chalk">{deadline.title}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-faint">
                    <span className="inline-flex items-center gap-1.5" style={{ color: tone.text }}>
                      <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: tone.color }} />
                      {tone.label}
                    </span>
                    {deadline.isEstimate ? <span>Estimated date</span> : null}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
