import { hexToRgba, whoTone } from "@/lib/client/theme";
import type { Deadline } from "@/lib/types";
import { CalendarIcon } from "@/components/icons";
import { SectionCard, SectionHeader } from "@/components/ui";

export function DeadlineMiniList({ deadlines }: { deadlines: Deadline[] }) {
  return (
    <SectionCard>
      <SectionHeader
        icon={<CalendarIcon size={17} />}
        title="Deadlines ahead"
        hint="Shared. Counted down. No surprises."
      />

      {deadlines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.015] px-4 py-8 text-center">
          <p className="text-2xl" aria-hidden="true">
            🌤️
          </p>
          <p className="mt-2 text-sm font-medium text-white">
            No deadlines in sight.
          </p>
          <p className="mt-1 text-xs text-muted">Rare air. Use it to get ahead.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {deadlines.map((deadline) => {
            const tone = whoTone(deadline.who);
            return (
              <li
                key={deadline.id}
                className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
              >
                <div
                  className="grid size-12 shrink-0 place-items-center rounded-xl border text-center"
                  style={{
                    borderColor: hexToRgba(tone.color, 0.25),
                    backgroundColor: hexToRgba(tone.color, 0.1),
                  }}
                >
                  <span className="font-display text-lg font-bold leading-none tabular-nums text-white">
                    {deadline.daysLeft}
                  </span>
                  <span className="mt-0.5 text-3xs font-semibold uppercase tracking-[0.08em] text-muted">
                    {deadline.daysLeft === 1 ? "day" : "days"}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">
                    {deadline.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className="badge"
                      style={{
                        backgroundColor: hexToRgba(tone.color, 0.12),
                        color: tone.text,
                      }}
                    >
                      {tone.label}
                    </span>
                    {deadline.isEstimate ? (
                      <span className="badge border border-white/10 bg-white/[0.04] text-soft">
                        estimate
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
