import { cn } from "@/client/core/cn";
import type { Cheer, Me } from "@/shared/types";
import { MailHeart } from "./ChatParts";

const zoned = (options: Intl.DateTimeFormatOptions, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone });

/** "Wed 23 Dec 2026", used as the heading above each day's messages. */
export function dayOf(cheer: Cheer, timeZone: string): string {
  return zoned({ weekday: "short", day: "numeric", month: "short", year: "numeric" }, timeZone)
    .format(cheer.createdAt)
    .replace(",", "");
}

export function Message({
  item,
  me,
  arrived,
  reduced,
}: {
  item: Cheer;
  me: Me;
  /** It was unread when it appeared, so it gets a heart. */
  arrived: boolean;
  reduced: boolean;
}) {
  const mine = item.fromUser === me.id;
  return (
    <article
      data-cheer-id={item.id}
      className={cn(
        "w-fit max-w-[88%] rounded-2xl px-3.5 py-2",
        mine ? "ml-auto rounded-br-[4px]" : "rounded-bl-[4px]",
        item.fromUser === "samu" ? "tint-samu" : "tint-sansu",
      )}
    >
      <p className="meta flex flex-wrap gap-x-2">
        <span>{mine ? "You" : me.partner.nickname}</span>
        {!mine && arrived ? <MailHeart id={item.id} reduced={reduced} /> : null}
        <time dateTime={new Date(item.createdAt).toISOString()}>
          {zoned({ hour: "2-digit", minute: "2-digit" }, me.timeZone).format(item.createdAt)}
        </time>
        {mine && item.seen ? <span>Seen</span> : null}
      </p>
      <p className="mt-0.5 whitespace-pre-wrap break-words text-ink">{item.message}</p>
    </article>
  );
}
