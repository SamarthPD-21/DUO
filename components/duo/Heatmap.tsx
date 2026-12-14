import { formatShortDate, todayISO } from "@/lib/client/date";
import type { Dashboard } from "@/lib/types";
import { INTENSITY_ALPHA, MEMBERS, hexToRgba } from "@/lib/client/theme";

type HeatmapDay = Dashboard["team"]["heatmap"][number];

const EMPTY = "#232838";

function level(value: number): number {
  return Math.min(4, Math.max(0, Math.round(value)));
}

function half(color: string, value: number): string {
  const step = level(value);
  return step === 0 ? EMPTY : hexToRgba(color, INTENSITY_ALPHA[step]);
}

const CELL = "size-4 shrink-0 sm:size-[1.15rem]";

/** Twelve weeks of days. Each square is split: Samu's half on top, Sansu's underneath, like the walls. */
export default function Heatmap({ days }: { days: HeatmapDay[] }) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weeks: HeatmapDay[][] = [];
  for (let index = 0; index < sorted.length; index += 7) {
    weeks.push(sorted.slice(index, index + 7));
  }
  const activeDays = sorted.filter((day) => day.samu > 0 || day.sansu > 0).length;
  const today = todayISO();
  const summary =
    activeDays === 1 ? "Your first day together" : `${activeDays} days active together`;

  return (
    <div>
      <p className="mb-3 text-sm text-soft">{summary}</p>

      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div
          className="flex gap-1 overflow-x-auto pb-1"
          role="group"
          tabIndex={0}
          aria-label={`Activity for the last ${sorted.length} days. Top half of each square is Samu, bottom half is Sansu.`}
        >
          {weeks.map((week) => (
            <div key={week[0]?.date ?? "week"} className="flex flex-col gap-1">
              {week.map((day) => {
                const summaryText =
                  day.samu === 0 && day.sansu === 0 ? "quiet day" : `Samu ${day.samu} of 4, Sansu ${day.sansu} of 4`;
                const isToday = day.date === today;
                return (
                  <div
                    key={day.date}
                    role="img"
                    aria-label={`${formatShortDate(day.date)}${isToday ? ", today" : ""}: ${summaryText}`}
                    title={`${formatShortDate(day.date)}${isToday ? " (today)" : ""}: ${summaryText}`}
                    className={`${CELL} flex flex-col gap-px overflow-hidden rounded-[4px] ${isToday ? "ring-1 ring-chalk/70 ring-offset-1 ring-offset-night" : ""}`}
                  >
                    <span className="flex-1" style={{ backgroundColor: half(MEMBERS.samu.accent, day.samu) }} />
                    <span className="flex-1" style={{ backgroundColor: half(MEMBERS.sansu.accent, day.sansu) }} />
                  </div>
                );
              })}
              {week.length < 7
                ? Array.from({ length: 7 - week.length }, (_, index) => (
                    <div key={`pad-${index}`} className={CELL} aria-hidden="true" />
                  ))
                : null}
            </div>
          ))}
        </div>

        <div className="flex min-h-11 items-center gap-4 text-[0.8125rem] text-muted">
          {(["samu", "sansu"] as const).map((id) => (
            <span key={id} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ backgroundColor: MEMBERS[id].accent }} />
              {MEMBERS[id].nickname}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-[3px] border border-chalk/70" />
            Today
          </span>
        </div>
      </div>

      <details className="mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-[0.8125rem] font-medium text-muted">
          Show as a table
        </summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">Daily activity for the last {sorted.length} days</caption>
            <thead className="sticky top-0 bg-ink-850 text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Day</th>
                <th scope="col" className="px-3 py-2 font-medium">Samu</th>
                <th scope="col" className="px-3 py-2 font-medium">Sansu</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((day) => (
                <tr key={day.date} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 font-medium text-soft">
                    {formatShortDate(day.date)}{day.date === today ? " (today)" : ""}
                  </th>
                  <td className="tabular px-3 py-2 text-muted">{day.samu} of 4</td>
                  <td className="tabular px-3 py-2 text-muted">{day.sansu} of 4</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
