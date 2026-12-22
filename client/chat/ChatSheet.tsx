"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Cheer, Me } from "@/shared/types";
import { isAbort } from "@/client/core/api";
import { useDraftGuard } from "@/client/core/live";
import { useCalmMotion } from "@/client/core/motion";
import { Sheet } from "@/client/ui/Sheet";
import { MailHeart, SendHearts, Suggestions } from "./ChatParts";
import { useCheerReceipts } from "./useSeenReceipts";
import { useConversation } from "./useConversation";

function groupLabel(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(date);
}

function sameDay(a: number, b: number, timeZone: string) {
  return groupLabel(new Date(a), timeZone) === groupLabel(new Date(b), timeZone);
}

function firstUnreadIndex(items: Cheer[], meId: string) {
  return items.findIndex((item) => item.fromUser !== meId && !item.seen);
}

export function HomeChat({ me, open, onClose }: { me: Me; open: boolean; onClose: () => void }) {
  const id = useId();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [sentSeq, setSentSeq] = useState(0);
  const [sent, setSent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const [dividerId, setDividerId] = useState<number | null>(null);
  const [arrivalNote, setArrivalNote] = useState("");
  const [positioned, setPositioned] = useState(false);

  const thread = useConversation(open, me.id);
  const { reduced } = useCalmMotion();
  const follow = useRef(true);
  const wasOpen = useRef(false);
  const composer = useRef<HTMLTextAreaElement>(null);
  const lastSeenHead = useRef<number | null>(null);
  const scrollTop = useRef(0);
  const pendingAnchor = useRef<{ id: number; offset: number } | null>(null);

  const { listRef, popped, failed, retry } = useCheerReceipts({
    open: open && thread.loaded && positioned,
    meId: me.id,
    cheers: thread.cheers,
    onSeen: thread.markLocal,
  });
  useDraftGuard(Boolean(message.trim()));

  const items = thread.cheers;
  const newest = items[items.length - 1]?.id ?? null;

  useEffect(() => {
    if (open) return;
    const t = window.setTimeout(() => {
      setPositioned(false);
      setShowNew(false);
      setNewCount(0);
      setDividerId(null);
      setArrivalNote("");
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  // Initial positioning on open.
  useEffect(() => {
    const list = listRef.current;
    if (!open || !thread.loaded || !list || positioned) return;
    const idx = firstUnreadIndex(items, me.id);
    const timer = window.setTimeout(() => {
      if (idx >= 0) {
        const target = items[idx];
        setDividerId(target.id);
        const node = list.querySelector<HTMLElement>(`[data-cheer-id="${target.id}"]`);
        if (node) {
          const top = node.offsetTop - list.clientHeight * 0.2;
          list.scrollTop = Math.max(0, top);
          follow.current = false;
        } else {
          list.scrollTop = list.scrollHeight;
          follow.current = true;
        }
      } else {
        if (lastSeenHead.current && newest && lastSeenHead.current !== newest && !follow.current) {
          list.scrollTop = scrollTop.current;
        } else {
          list.scrollTop = list.scrollHeight;
          follow.current = true;
        }
        setDividerId(null);
      }
      setPositioned(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, thread.loaded, items, me.id, listRef, newest, positioned]);

  // Preserve anchor on prepend and follow new arrivals.
  useEffect(() => {
    const list = listRef.current;
    if (!open || !list || !positioned) return;
    if (pendingAnchor.current) {
      const { id: anchorId, offset } = pendingAnchor.current;
      const node = list.querySelector<HTMLElement>(`[data-cheer-id="${anchorId}"]`);
      if (node) list.scrollTop = node.offsetTop - offset;
      pendingAnchor.current = null;
      return;
    }
    // New arrivals.
    if (
      wasOpen.current &&
      newest !== null &&
      lastSeenHead.current !== null &&
      newest !== lastSeenHead.current
    ) {
      const prev = lastSeenHead.current;
      const added = items.filter((item) => item.id > prev).length;
      if (follow.current) {
        list.scrollTop = list.scrollHeight;
        setShowNew(false);
        setNewCount(0);
      } else if (added > 0) {
        setNewCount(added);
        setShowNew(true);
        setArrivalNote(`${added} new ${added === 1 ? "message" : "messages"}`);
      }
    } else if (follow.current) {
      list.scrollTop = list.scrollHeight;
    }
  }, [open, newest, items, listRef, positioned]);

  useEffect(() => {
    wasOpen.current = open;
    if (open && newest !== null) lastSeenHead.current = newest;
    if (!open && newest !== null) lastSeenHead.current = newest;
  }, [open, newest]);

  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: me.timeZone,
  });

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError(false);
    try {
      follow.current = true;
      setShowNew(false);
      setNewCount(0);
      await thread.send(text);
      setMessage("");
      setSent(true);
      setSentSeq((value) => value + 1);
      window.requestAnimationFrame(() => {
        const list = listRef.current;
        if (list) list.scrollTop = list.scrollHeight;
      });
    } catch (error) {
      if (!isAbort(error)) setSendError(true);
    } finally {
      setSending(false);
    }
  }

  function onScroll(event: React.UIEvent<HTMLDivElement>) {
    const list = event.currentTarget;
    scrollTop.current = list.scrollTop;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
    follow.current = nearBottom;
    if (nearBottom) {
      setShowNew(false);
      setNewCount(0);
      if (newest !== null) lastSeenHead.current = newest;
    }
  }

  async function loadOlder() {
    const list = listRef.current;
    if (list) {
      const first = items[0];
      if (first) {
        const node = list.querySelector<HTMLElement>(`[data-cheer-id="${first.id}"]`);
        pendingAnchor.current = { id: first.id, offset: node ? node.offsetTop - list.scrollTop : 0 };
      }
    }
    await thread.loadMore();
  }

  function jumpToNew() {
    const list = listRef.current;
    if (!list) return;
    const prev = lastSeenHead.current;
    const firstNew = prev === null ? null : (items.find((item) => item.id > prev) ?? null);
    if (firstNew) {
      const node = list.querySelector<HTMLElement>(`[data-cheer-id="${firstNew.id}"]`);
      if (node) node.scrollIntoView({ block: "start" });
    } else {
      list.scrollTop = list.scrollHeight;
    }
    setShowNew(false);
    setNewCount(0);
    follow.current = false;
  }

  const partnerMark = me.partner.id === "samu" ? "rounded-md bg-pine" : "rounded-full bg-clay";

  return (
    <Sheet
      open={open}
      title={`Chat with ${me.partner.nickname}`}
      titleIcon={<span aria-hidden="true" className={`size-3 ${partnerMark}`} />}
      onClose={onClose}
      busy={sending}
      variant="drawer"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 pb-[env(safe-area-inset-bottom)]">
        {thread.hasOlder ? (
          <button
            type="button"
            className="btn-link min-h-[44px]"
            disabled={thread.loadingMore}
            onClick={() => void loadOlder()}
          >
            {thread.loadingMore
              ? "Loading…"
              : dividerId !== null
                ? "Load older messages"
                : "Load older messages"}
          </button>
        ) : null}
        <div className="relative min-h-0 flex-1">
          <div
            ref={listRef}
            role="log"
            aria-label="Chat messages"
            aria-relevant="additions"
            tabIndex={0}
            className="h-full space-y-2 overflow-y-auto overscroll-contain px-1 py-1"
            onScroll={onScroll}
          >
            {!thread.loaded ? (
              <p className="meta">Loading messages…</p>
            ) : items.length === 0 ? (
              <p className="meta">Leave a little note for {me.partner.nickname}.</p>
            ) : (
              items.map((item, index) => {
                const mine = item.fromUser === me.id;
                const alignment = mine ? "ml-auto" : "";
                const tint = item.fromUser === "samu" ? "tint-samu" : "tint-sansu";
                const prev = items[index - 1];
                const showDate = !prev || !sameDay(prev.createdAt, item.createdAt, me.timeZone);
                const showDivider = dividerId === item.id;
                return (
                  <div key={item.id} className="space-y-2">
                    {showDate ? (
                      <p
                        className="meta py-1 text-center"
                        aria-label={groupLabel(new Date(item.createdAt), me.timeZone)}
                      >
                        {groupLabel(new Date(item.createdAt), me.timeZone)}
                      </p>
                    ) : null}
                    {showDivider ? (
                      <div className="flex items-center gap-2 py-1" aria-label="New messages">
                        <span className="h-px flex-1 bg-rule" aria-hidden="true" />
                        <span className="meta text-graphite">New messages</span>
                        <span className="h-px flex-1 bg-rule" aria-hidden="true" />
                      </div>
                    ) : null}
                    <article
                      data-cheer-id={item.id}
                      className={`w-fit max-w-[88%] rounded-xl px-3 py-2 ${alignment} ${tint}`}
                    >
                      <p className="meta flex flex-wrap gap-x-2">
                        <span>{mine ? "You" : me.partner.nickname}</span>
                        {!mine && popped.includes(item.id) ? (
                          <MailHeart id={item.id} reduced={reduced} />
                        ) : null}
                        <time dateTime={new Date(item.createdAt).toISOString()}>
                          {time.format(item.createdAt)}
                        </time>
                        {mine && item.seen ? <span>Seen</span> : null}
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-[0.9375rem] text-ink">
                        {item.message}
                      </p>
                    </article>
                  </div>
                );
              })
            )}
          </div>
          {showNew ? (
            <button
              type="button"
              className="btn-ghost absolute bottom-2 left-1/2 -translate-x-1/2 shadow-sm"
              onClick={jumpToNew}
            >
              {newCount} new {newCount === 1 ? "message" : "messages"} ↓
            </button>
          ) : null}
        </div>
        <p className="sr-only" aria-live="polite">
          {arrivalNote}
        </p>

        {!message.trim() ? (
          <Suggestions
            onPick={(text) => {
              setMessage(text);
              setSent(false);
              composer.current?.focus();
            }}
          />
        ) : null}
        <form onSubmit={send} className="flex items-end gap-2">
          <label htmlFor={`${id}-message`} className="sr-only">
            Chat message
          </label>
          <textarea
            ref={composer}
            id={`${id}-message`}
            className="field min-h-[44px] min-w-0 flex-1 resize-y"
            rows={1}
            placeholder="Write a message…"
            value={message}
            maxLength={280}
            readOnly={sending}
            style={{ maxHeight: "7.5rem" }}
            onChange={(event) => {
              setMessage(event.target.value);
              setSent(false);
            }}
          />
          <span className="relative">
            <button type="submit" className="btn-primary" disabled={sending || !message.trim()}>
              {sending ? "Sending…" : "Send"}
            </button>
            <SendHearts seq={sentSeq} reduced={reduced} />
          </span>
        </form>
        {sent ? (
          <p role="status" className="meta text-pine">
            Sent.
          </p>
        ) : null}
        {sendError ? (
          <p role="alert" className="error-text">
            Couldn’t send. Your message is still here.
          </p>
        ) : null}
        {thread.loadError ? (
          <p role="alert" className="error-text">
            {thread.loadError}{" "}
            <button type="button" className="btn-link" onClick={thread.retryLoad}>
              Try again
            </button>
          </p>
        ) : null}
        {failed.length > 0 ? (
          <button type="button" className="btn-link" onClick={retry}>
            Retry marking messages seen
          </button>
        ) : null}
      </div>
    </Sheet>
  );
}
