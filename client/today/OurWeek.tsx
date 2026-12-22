"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatLongDate } from "@/client/core/dates";
import { useCalmMotion } from "@/client/core/motion";
import type { WorkDay } from "@/shared/types";
import {
  METRICS,
  PEOPLE,
  axisStep,
  pairsKey,
  personalBest,
  personTotals,
  totalLine,
  valuesFor,
  weekMessage,
  type Metric,
} from "./weekSummary";

const METRIC_KEY = "duo.work-metric";
const PLOT = 112;
const GAP = 3;

function readMetric(): Metric {
  try {
    const saved = localStorage.getItem(METRIC_KEY);
    const found = METRICS.find((option) => option.id === saved);
    return found?.id ?? "tasks";
  } catch {
    return "tasks";
  }
}

function Detail({ day, mine, theirs }: { day: string; mine: number; theirs: number }) {
  return (
    <>
      {formatLongDate(day)} · Samu {mine} · Sansu {theirs}
    </>
  );
}

export function OurWeek({ work, browsingAnotherDate }: { work: WorkDay[]; browsingAnotherDate: boolean }) {
  const heading = useId();
  const detail = useId();
  const status = useId();
  const tableId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const prev = useRef<{ key: string; metric: Metric; heights: number[] } | null>(null);
  const fadeTimer = useRef<number | null>(null);
  const { reduced } = useCalmMotion();

  const [metric, setMetric] = useState<Metric>("tasks");
  const [selected, setSelected] = useState(work.length - 1);
  const [tabDay, setTabDay] = useState(work.length - 1);
  const [bars, setBars] = useState<number[] | null>(null);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = readMetric();
      setMetric((current) => (current === saved ? current : saved));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(
    () => () => {
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    },
    [],
  );

  const values = valuesFor(work, metric);
  const step = axisStep(Math.max(0, ...values.flat()));
  const peak = step * 3;
  const totals = personTotals(values);
  const key = pairsKey(metric, values);
  const todayIndex = work.length - 1;
  const metricLabel = METRICS.find((option) => option.id === metric)?.label ?? "Tasks done";
  const range = work.length > 0 ? `${work[0].date.slice(5)}–${work[work.length - 1].date.slice(5)}` : "";

  const heights = values.flat().map((value) => (value === 0 ? 0 : Math.max(3, (value / peak) * PLOT)));

  useEffect(() => {
    const previous = prev.current;
    prev.current = { key, metric, heights };
    if (!previous || previous.key === key || reduced) return;
    if (previous.metric !== metric) return;
    if (previous.heights.length !== heights.length) return;
    const from = previous.heights;
    const raf = window.requestAnimationFrame(() => {
      setBars(from);
      window.requestAnimationFrame(() => setBars(heights));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [key, metric, heights, reduced]);

  const rendered = bars && bars.length === heights.length ? bars : heights;

  function choose(next: Metric) {
    if (next === metric) return;
    if (!reduced) {
      setFading(true);
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
      fadeTimer.current = window.setTimeout(() => {
        setFading(false);
        fadeTimer.current = null;
      }, 160);
    }
    setBars(null);
    setMetric(next);
    try {
      localStorage.setItem(METRIC_KEY, next);
    } catch {
      /* keep for this view */
    }
  }

  function move(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      setSelected(todayIndex);
      buttons.current[todayIndex]?.focus();
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setSelected(0);
      setTabDay(0);
      buttons.current[0]?.focus();
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setSelected(todayIndex);
      setTabDay(todayIndex);
      buttons.current[todayIndex]?.focus();
      return;
    }
    const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(index + offset, work.length - 1));
    setSelected(next);
    setTabDay(next);
    buttons.current[next]?.focus();
  }

  const selectedDay = work[Math.max(0, Math.min(selected, work.length - 1))];
  const selectedValues = values[Math.max(0, Math.min(selected, work.length - 1))] ?? [0, 0];

  return (
    <section id="our-week" className="scroll-mt-20 space-y-4 pt-6" aria-labelledby={heading}>
      <hr className="rule" />
      <div className="space-y-1">
        <h2 id={heading} tabIndex={-1} className="text-[1.25rem] leading-[1.625rem] font-semibold text-ink">
          Our week
        </h2>
        <p className="text-[1rem] text-ink">{totalLine(metric, values)}</p>
        <p className="meta">
          {range
            ? `Seven days${browsingAnotherDate ? " through today" : ""} · ${range}`
            : `Seven days${browsingAnotherDate ? " through today" : ""}`}
        </p>
      </div>

      <div role="group" aria-label="Work metric" className="flex flex-wrap gap-2">
        {METRICS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === metric}
            onClick={() => choose(id)}
            className={
              id === metric
                ? "btn-primary !min-h-[44px] !px-3 !py-2 text-[0.875rem]"
                : "btn-ghost !min-h-[44px] !px-3 !py-2 text-[0.875rem]"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-graphite">
        {PEOPLE.map(({ id, name, shape }, index) => (
          <p key={id} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 ${shape}`} />
            <span>{name}</span>
            <strong className="tabular-nums text-ink">{totals[index]}</strong>
          </p>
        ))}
      </div>

      <div className={fading ? "motion-safe:animate-[work-fade_160ms_ease-out]" : ""}>
        <p className="meta mb-2">Up to {peak} per day</p>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
          <div
            aria-hidden="true"
            className="flex h-[112px] flex-col justify-between text-right text-xs tabular-nums text-graphite"
          >
            {[3, 2, 1, 0].map((scale) => (
              <span key={scale}>{scale * step}</span>
            ))}
          </div>
          <div className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 flex h-[112px] flex-col justify-between"
            >
              {[0, 1, 2, 3].map((line) => (
                <div key={line} className="border-t border-rule" />
              ))}
            </div>
            <div className="grid grid-cols-7 gap-x-1" role="group" aria-label="Seven day chart">
              {work.map(({ date }, index) => {
                const isToday = index === todayIndex;
                const isSelected = index === selected;
                const dayValues = values[index];
                const label = formatLongDate(date);
                const aria = `${label}, ${metricLabel}, Samu ${dayValues[0]}, Sansu ${dayValues[1]}${isToday ? ", today" : ""}`;
                return (
                  <button
                    key={date}
                    ref={(node) => {
                      buttons.current[index] = node;
                    }}
                    type="button"
                    tabIndex={index === tabDay ? 0 : -1}
                    aria-label={aria}
                    aria-describedby={isSelected ? detail : undefined}
                    onFocus={() => {
                      setSelected(index);
                      setTabDay(index);
                    }}
                    onClick={() => {
                      setSelected(index);
                      setTabDay(index);
                    }}
                    onKeyDown={(event) => move(event, index)}
                    className={`min-w-0 rounded px-0.5 pb-1 pt-1 ${isSelected ? "bg-tint" : "hover:bg-tint/60"}`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-[112px] items-end justify-center"
                      style={{ gap: GAP }}
                    >
                      {PEOPLE.map(({ id, shape }, person) => {
                        const h = rendered[index * 2 + person] ?? 0;
                        const animate = bars !== null && bars.length === heights.length && !reduced;
                        return (
                          <span
                            key={id}
                            className={`w-[10px] max-w-[40%] ${shape} ${h === 0 ? "opacity-25" : ""}`}
                            style={{
                              height: h === 0 ? 2 : h,
                              transformOrigin: "bottom",
                              transition: animate ? "height 240ms ease-out" : undefined,
                            }}
                          />
                        );
                      })}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`meta mt-1 block text-center text-xs ${isToday ? "font-semibold text-ink underline underline-offset-4" : ""}`}
                    >
                      {label.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <p id={detail} className="meta min-h-5" aria-live="polite">
        {selectedDay ? (
          <Detail day={selectedDay.date} mine={selectedValues[0]} theirs={selectedValues[1]} />
        ) : null}
      </p>
      <p id={status} className="sr-only" aria-live="polite">
        {weekMessage(metric, values)}
      </p>
      <p className="text-[0.9375rem] text-graphite">{weekMessage(metric, values)}</p>

      <div className="grid grid-cols-1 gap-2 text-sm text-graphite sm:grid-cols-2">
        {PEOPLE.map(({ id, name, shape }, index) => {
          const best = personalBest(values, index);
          return (
            <p key={id} className="flex items-center gap-2">
              <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 ${shape}`} />
              <span>{name}</span>
              <span className="tabular-nums text-ink">{values[todayIndex]?.[index] ?? 0} today</span>
              <span className="text-rule" aria-hidden="true">
                ·
              </span>
              <span className="tabular-nums">{best === null ? "—" : `${best} best`}</span>
              {best === null ? <span className="sr-only">No earlier activity</span> : null}
            </p>
          );
        })}
      </div>

      {metric === "solved" ? (
        <p className="meta">Solved includes logged and estimated contributions.</p>
      ) : null}

      <details className="border-t border-rule pt-2">
        <summary className="btn-link min-h-[44px]">View data table</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm text-graphite" aria-describedby={heading}>
            <caption id={tableId} className="sr-only">
              {metricLabel}, exact values for seven days ending {work[todayIndex]?.date ?? ""}.
            </caption>
            <thead>
              <tr className="border-b border-rule text-ink">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Day
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Samu
                </th>
                <th scope="col" className="py-2 font-semibold">
                  Sansu
                </th>
              </tr>
            </thead>
            <tbody>
              {work.map(({ date }, index) => (
                <tr key={date} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-3 font-normal text-ink">
                    {formatLongDate(date)}
                    {index === todayIndex ? " (today)" : ""}
                  </th>
                  <td className="py-2 pr-3 tabular-nums">{values[index][0]}</td>
                  <td className="py-2 tabular-nums">{values[index][1]}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="text-ink">
                <th scope="row" className="py-2 pr-3 font-semibold">
                  Total
                </th>
                <td className="py-2 pr-3 font-semibold tabular-nums">{totals[0]}</td>
                <td className="py-2 font-semibold tabular-nums">{totals[1]}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </details>
    </section>
  );
}
