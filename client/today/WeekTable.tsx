import { formatLongDate } from "@/client/core/dates";
import type { WorkDay } from "@/shared/types";
import { METRICS, PEOPLE, personalBest, personTotals, type Metric } from "./weekSummary";

const CELL = "py-2 pr-3 tabular-nums";

/** The chart's exact numbers, for reading rather than glancing. */
export function WeekTable({ work, values, metric }: { work: WorkDay[]; values: number[][]; metric: Metric }) {
  const totals = personTotals(values);
  const last = work.length - 1;
  return (
    <details>
      <summary className="btn-link cursor-pointer list-none text-[0.875rem]! [&::-webkit-details-marker]:hidden">
        View data table
      </summary>
      <table className="mb-3 w-full text-left text-sm text-graphite">
        <caption className="sr-only">
          {METRICS.find(({ id }) => id === metric)!.label} on each of the last seven days.
        </caption>
        <thead>
          <tr className="border-b border-rule text-ink">
            <th scope="col" className={CELL}>
              Day
            </th>
            {PEOPLE.map(({ id, name }) => (
              <th key={id} scope="col" className={CELL}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {work.map(({ date }, index) => (
            <tr key={date} className="border-b border-rule">
              <th scope="row" className={`${CELL} font-normal text-ink`}>
                {formatLongDate(date)}
                {index === last ? " (today)" : ""}
              </th>
              {values[index].map((value, person) => (
                <td key={PEOPLE[person].id} className={CELL}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot className="text-ink">
          <tr>
            <th scope="row" className={CELL}>
              Total
            </th>
            {totals.map((total, person) => (
              <td key={PEOPLE[person].id} className={`${CELL} font-semibold`}>
                {total}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={`${CELL} font-normal`}>
              Best before today
            </th>
            {PEOPLE.map(({ id }, person) => (
              <td key={id} className={CELL}>
                {personalBest(values, person) ?? "—"}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {metric === "solved" ? (
        <p className="meta mb-3">Solved includes problems logged by hand and CodeChef estimates.</p>
      ) : null}
    </details>
  );
}
