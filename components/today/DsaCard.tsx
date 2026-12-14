import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { BrickWall } from "@/components/ui/BrickWall";
import { Skeleton } from "@/components/ui";

/** The hero of Today: problems solved against the daily target, one brick per problem. Opens DSA. */
export function DsaCard({
  dsa,
  color,
}: {
  dsa: { solved: number; target: number } | null;
  color: string;
}) {
  if (!dsa) return <Skeleton className="h-[7.5rem] w-full rounded-2xl" />;
  const { solved, target } = dsa;
  const hit = target > 0 && solved >= target;
  const extra = Math.max(0, solved - target);
  const left = Math.max(0, target - solved);

  return (
    <Link
      href="/dsa"
      data-testid="today-dsa-link"
      className="block rounded-2xl border border-line p-4 transition-colors duration-150 hover:border-line-strong"
      style={{ backgroundColor: `color-mix(in oklab, ${color} 7%, #161a26)` }}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-display text-sm font-semibold tracking-wide text-muted">DSA</span>
          {target > 0 ? (
            <span className="mt-1 block font-display text-[1.375rem] font-bold leading-tight text-chalk">
              Solve {target} {target === 1 ? "problem" : "problems"} today
            </span>
          ) : (
            <span className="mt-1 block font-display text-[1.375rem] font-bold leading-tight text-chalk">
              Set a daily target
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1 pt-0.5 text-sm text-soft">
          {target > 0 ? (
            <span className="tabular text-sm text-muted">
              {extra > 0 ? (
                <>
                  <span className="font-semibold text-chalk">{solved}/{target}</span> · One extra!
                </>
              ) : (
                <>
                  <span className="font-semibold text-chalk">{solved}</span> of {target}
                </>
              )}
            </span>
          ) : null}
          <ChevronRightIcon size={16} />
        </span>
      </span>
      {target > 0 ? (
        <>
          <BrickWall done={solved} total={target} color={color} className="mt-3" />
          <span className="mt-2 block text-[0.8125rem] text-muted">
            {hit
              ? extra > 0
                ? "Target hit. Anything more is a bonus."
                : "Target hit. Anything more is a bonus."
              : left === 1
                ? "One problem to get started"
                : `${left} to go`}
          </span>
        </>
      ) : (
        <span className="mt-2 block text-[0.8125rem] text-muted">Pick a target in DSA settings.</span>
      )}
    </Link>
  );
}
