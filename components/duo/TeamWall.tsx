import { MEMBERS } from "@/lib/client/theme";
import type { UserId } from "@/lib/types";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { BrickWall } from "@/components/ui/BrickWall";

export interface WallProgress {
  done: number;
  total: number;
}

/** Both people's day as one wall: Samu's row on top, Sansu's underneath. */
export function TeamWall({ progress }: { progress: Record<UserId, WallProgress> }) {
  const done = progress.samu.done + progress.sansu.done;
  const total = progress.samu.total + progress.sansu.total;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <section aria-labelledby="team-wall-heading">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 id="team-wall-heading" className="font-display text-lg font-semibold">Today&apos;s wall</h2>
          <p className="text-sm text-muted">
            {total === 0
              ? "Nothing planned yet on either side."
              : `Together: ${done} of ${total} done`}
          </p>
        </div>
        <AnimatedNumber
          value={percent}
          suffix="%"
          className="font-display text-4xl leading-none font-extrabold text-chalk"
        />
      </div>
      <div className="space-y-3">
        {(["samu", "sansu"] as const).map((id) => {
          const member = MEMBERS[id];
          const row = progress[id];
          return (
            <div key={id} className="grid grid-cols-[4.5rem_1fr] items-center gap-3">
              <span className="flex items-center gap-2 text-sm font-medium text-chalk">
                <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: member.accent }} />
                {member.nickname}
              </span>
              <div>
                <BrickWall done={row.done} total={row.total} color={member.accent} />
                <p className="tabular mt-1 text-xs text-faint">
                  {row.done} of {row.total}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
