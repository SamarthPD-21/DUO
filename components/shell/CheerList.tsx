import { timeAgo } from "@/lib/client/date";
import { MEMBERS } from "@/lib/client/theme";
import type { Cheer } from "@/lib/types";

export function CheerList({ cheers }: { cheers: Cheer[] }) {
  if (cheers.length === 0) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-sm font-medium text-chalk">No cheers yet</p>
        <p className="mt-1 text-xs text-muted">
          Send the first one from the Us page. It costs nothing and it lands.
        </p>
      </div>
    );
  }

  return (
    <ul className="max-h-80 divide-y divide-line overflow-y-auto">
      {cheers.map((cheer) => {
        const sender = MEMBERS[cheer.fromUser];
        return (
          <li key={cheer.id} className="flex gap-3 px-4 py-3">
            <span
              className="mt-1.5 size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: sender.accent }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-chalk">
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
