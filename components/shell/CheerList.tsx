import { timeAgo } from "@/lib/client/date";
import { MEMBERS } from "@/lib/client/theme";
import type { Cheer } from "@/lib/types";

export function CheerList({ cheers }: { cheers: Cheer[] }) {
  if (cheers.length === 0) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-2xl" aria-hidden="true">
          💌
        </p>
        <p className="mt-2 text-sm font-medium text-white">No cheers yet.</p>
        <p className="mt-1 text-xs text-muted">
          Send the first one from the Duo page. It costs nothing, it lands hard.
        </p>
      </div>
    );
  }

  return (
    <ul className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto">
      {cheers.map((cheer) => {
        const sender = MEMBERS[cheer.fromUser];
        return (
          <li key={cheer.id} className="flex gap-3 px-4 py-3">
            <span
              className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold text-ink-950"
              style={{ backgroundColor: sender.accent }}
              aria-hidden="true"
            >
              {sender.nickname.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">
                {sender.nickname}
                <span className="ml-2 font-normal text-faint">
                  {timeAgo(cheer.createdAt)}
                </span>
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-soft">
                {cheer.message}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
