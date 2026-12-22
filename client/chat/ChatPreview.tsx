"use client";

import { useState } from "react";
import { api, isAbort } from "@/client/core/api";
import { cn } from "@/client/core/cn";
import { sayDate, zoneClock } from "@/client/core/dates";
import { useDraftGuard } from "@/client/core/drafts";
import { useCalmMotion } from "@/client/core/motion";
import { EndMark } from "@/client/ui/EndMark";
import type { Cheer, Me } from "@/shared/types";
import { SendHearts } from "./ChatParts";

function sentAt(cheer: Cheer, me: Me) {
  const { date, time } = zoneClock(cheer.createdAt, me.timeZone);
  return date === me.today ? time : sayDate(date, me.today);
}

/** The latest message, opening the whole conversation, with room to write back without leaving Today. */
export function ChatPreview({
  me,
  last,
  unread,
  onOpen,
  onSent,
}: {
  me: Me;
  last: Cheer | null;
  unread: number;
  onOpen: () => void;
  onSent: () => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const { reduced } = useCalmMotion();
  const partner = me.partner.nickname;
  const sender = last && (last.fromUser === me.id ? "You" : partner);
  useDraftGuard(text.trim() !== "");

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    setFailed(false);
    try {
      await api.sendCheer(message);
      setText("");
      setSentCount((count) => count + 1);
      await onSent();
    } catch (error) {
      if (!isAbort(error)) setFailed(true);
    } finally {
      setSending(false);
    }
  }

  const label = [
    `Chat with ${partner}`,
    unread > 0 ? `, ${unread} unread ${unread === 1 ? "message" : "messages"}` : "",
    last ? `. Latest, from ${sender}: ${last.message}` : "",
  ].join("");

  return (
    <div className="border-t border-rule px-4 pt-1 pb-3">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        className="flex min-h-[52px] w-full items-center gap-3 text-left"
        onClick={onOpen}
      >
        <EndMark who={last?.fromUser ?? me.partner.id} className="h-3 w-3" />
        <span className="min-w-0 flex-1">
          <span className="meta block">{last ? `${sender} · ${sentAt(last, me)}` : "Chat"}</span>
          <span className={cn("block truncate text-ink", unread > 0 && "font-semibold")}>
            {last ? last.message : `Leave a little note for ${partner}.`}
          </span>
        </span>
        {unread > 0 ? (
          <span className="shrink-0 rounded-full bg-rose/25 px-2.5 py-0.5 text-[0.8125rem] font-semibold text-ink">
            {unread > 99 ? "99+" : unread} new
          </span>
        ) : (
          <span className="shrink-0 text-[0.875rem] font-semibold text-pine">Open</span>
        )}
      </button>
      <form onSubmit={send} className="mt-1 flex items-center gap-2">
        <input
          className="field min-w-0 flex-1 rounded-full! border-rule! px-4!"
          aria-label={`Note to ${partner}`}
          placeholder={last?.fromUser === me.partner.id ? "Write back…" : "Say something nice…"}
          maxLength={280}
          value={text}
          readOnly={sending}
          onChange={(event) => setText(event.target.value)}
        />
        <span className="relative">
          <button
            type="submit"
            aria-label={`Post note to ${partner}`}
            className="btn-primary h-11 w-11 rounded-full! p-0!"
            disabled={sending || !text.trim()}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 20.5C6.5 16.4 3 13.2 3 9.3 3 6.6 5 4.8 7.4 4.8c1.8 0 3.5 1 4.6 2.7 1.1-1.7 2.8-2.7 4.6-2.7C19 4.8 21 6.6 21 9.3c0 3.9-3.5 7.1-9 11.2Z" />
            </svg>
          </button>
          <SendHearts seq={sentCount} reduced={reduced} />
        </span>
      </form>
      {failed ? (
        <p role="alert" className="error-text mt-1">
          Couldn’t send. Your note is still here.
        </p>
      ) : null}
    </div>
  );
}
