"use client";

import { Fragment, useState } from "react";
import { useCalmMotion } from "@/client/core/motion";
import type { Me } from "@/shared/types";
import { dayOf, Message } from "./Message";
import type { Conversation } from "./useConversation";
import { useSeenReceipts } from "./useSeenReceipts";
import { useThreadScroll } from "./useThreadScroll";

function NewMessagesLine() {
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="h-px flex-1 bg-rule" aria-hidden="true" />
      <span className="meta">New messages</span>
      <span className="h-px flex-1 bg-rule" aria-hidden="true" />
    </div>
  );
}

/** The loaded messages. Mounted once per opening, so each one starts at what is unread. */
export function ChatThread({ me, conversation }: { me: Me; conversation: Conversation }) {
  const { items, hasOlder, loadingOlder } = conversation;
  const [firstUnread] = useState(
    () => items.find((item) => item.fromUser !== me.id && !item.seen)?.id ?? null,
  );
  const { list, onScroll, newCount, showNew, holdPlace } = useThreadScroll(items, me.id, firstUnread);
  const receipts = useSeenReceipts(list, items, me.id, conversation.markSeen);
  const { reduced } = useCalmMotion();

  return (
    <>
      {hasOlder ? (
        <button
          type="button"
          className="btn-link self-start"
          disabled={loadingOlder}
          onClick={() => {
            holdPlace();
            void conversation.loadOlder();
          }}
        >
          {loadingOlder ? "Loading…" : "Load older messages"}
        </button>
      ) : null}
      <div className="relative min-h-0 flex-1">
        <div
          ref={list}
          role="log"
          aria-label="Chat messages"
          tabIndex={0}
          className="relative h-full space-y-2 overflow-y-auto overscroll-contain px-1 py-1"
          onScroll={onScroll}
        >
          {items.length === 0 ? <p className="meta">Leave a little note for {me.partner.nickname}.</p> : null}
          {items.map((item, index) => {
            const day = dayOf(item, me.timeZone);
            const previous = items[index - 1];
            return (
              <Fragment key={item.id}>
                {previous && dayOf(previous, me.timeZone) === day ? null : (
                  <p className="meta py-1 text-center">{day}</p>
                )}
                {item.id === firstUnread ? <NewMessagesLine /> : null}
                <Message item={item} me={me} arrived={receipts.arrived.includes(item.id)} reduced={reduced} />
              </Fragment>
            );
          })}
        </div>
        <p className="sr-only" aria-live="polite">
          {newCount > 0 ? `${newCount} new ${newCount === 1 ? "message" : "messages"}` : ""}
        </p>
        {newCount > 0 ? (
          <button
            type="button"
            className="btn-ghost absolute bottom-2 left-1/2 -translate-x-1/2 shadow-sm"
            onClick={showNew}
          >
            {newCount} new {newCount === 1 ? "message" : "messages"} ↓
          </button>
        ) : null}
      </div>
      {receipts.anyFailed ? (
        <button type="button" className="btn-link self-start" onClick={receipts.retry}>
          Retry marking messages seen
        </button>
      ) : null}
    </>
  );
}
