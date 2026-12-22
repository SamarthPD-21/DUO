"use client";

import { useEffect, useId, useState } from "react";
import { formatLongDate, formatRange } from "@/client/core/dates";
import { cn } from "@/client/core/cn";
import { EndMark } from "@/client/ui/EndMark";
import type { WorkDay } from "@/shared/types";
import { WeekChart } from "./WeekChart";
import { WeekTable } from "./WeekTable";
import { METRICS, PEOPLE, personTotals, totalLine, valuesFor, weekMessage, type Metric } from "./weekSummary";

const METRIC_KEY = "duo.work-metric";

/** Which measure to show, remembered on this device. */
function useMetric() {
  const [metric, setMetric] = useState<Metric>("tasks");
  useEffect(() => {
    // The server cannot know the saved choice, so it is applied just after the first paint.
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(METRIC_KEY);
        const known = METRICS.find(({ id }) => id === saved);
        if (known) setMetric(known.id);
      } catch {
        // Storage is blocked; the default still works.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function choose(next: Metric) {
    setMetric(next);
    try {
      localStorage.setItem(METRIC_KEY, next);
    } catch {
      // Kept for this visit only.
    }
  }
  return [metric, choose] as const;
}

/** What both of us did over the last seven days, side by side but counted together. */
export function OurWeek({ work }: { work: WorkDay[] }) {
  const heading = useId();
  const detail = useId();
  const [metric, choose] = useMetric();
  const last = work.length - 1;
  const [selected, setSelected] = useState(last);
  const values = valuesFor(work, metric);
  const totals = personTotals(values);

  return (
    <section aria-labelledby={heading} className="rounded-sheet border border-rule px-4 pt-3 pb-1">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={heading} className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">
          Our week
        </h2>
        <p className="meta">{formatRange(work[0].date, work[last].date)}</p>
      </div>
      <p className="mt-1 text-ink" aria-live="polite">
        {weekMessage(metric, values)}
      </p>

      <div
        role="group"
        aria-label="What to count"
        className="mt-3 grid grid-cols-3 gap-1 rounded-action bg-tint p-1"
      >
        {METRICS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === metric}
            onClick={() => choose(id)}
            className={cn(
              "min-h-[44px] rounded-[7px] px-1 text-[0.875rem] leading-tight font-semibold",
              id === metric ? "bg-sheet text-pine shadow-sm" : "text-graphite hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <WeekChart
        work={work}
        values={values}
        metric={metric}
        selected={selected}
        onSelect={setSelected}
        describedBy={detail}
      />

      <p id={detail} className="meta mt-2" aria-live="polite">
        {formatLongDate(work[selected].date)} · Samu {values[selected][0]} · Sansu {values[selected][1]}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule pt-2 text-[0.875rem]">
        {PEOPLE.map(({ id, name }, person) => (
          <span key={id} className="inline-flex items-center gap-2 text-graphite">
            <EndMark who={id} className="h-2.5 w-2.5" />
            {name} <strong className="tabular-nums text-ink">{totals[person]}</strong>
          </span>
        ))}
        <span className="text-ink">{totalLine(metric, values)}</span>
      </div>
      <WeekTable work={work} values={values} metric={metric} />
    </section>
  );
}
