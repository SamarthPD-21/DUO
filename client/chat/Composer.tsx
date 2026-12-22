"use client";

import { useRef, useState } from "react";
import { isAbort } from "@/client/core/api";
import { useCalmMotion } from "@/client/core/motion";
import { SendHearts, Suggestions } from "./ChatParts";

/** The message box. The draft lives with the page, so closing the chat keeps it. */
export function Composer({
  draft,
  onDraft,
  sending,
  onSending,
  onSend,
}: {
  draft: string;
  onDraft: (text: string) => void;
  sending: boolean;
  onSending: (sending: boolean) => void;
  onSend: (text: string) => Promise<void>;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<"sent" | "failed" | null>(null);
  const [sentCount, setSentCount] = useState(0);
  const { reduced } = useCalmMotion();
  const text = draft.trim();

  function write(next: string) {
    onDraft(next);
    setResult(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text || sending) return;
    onSending(true);
    setResult(null);
    try {
      await onSend(text);
      onDraft("");
      setResult("sent");
      setSentCount((count) => count + 1);
    } catch (error) {
      if (!isAbort(error)) setResult("failed");
    } finally {
      onSending(false);
    }
  }

  return (
    <>
      {text ? null : (
        <Suggestions
          onPick={(suggestion) => {
            write(suggestion);
            box.current?.focus();
          }}
        />
      )}
      <form onSubmit={submit} className="flex items-end gap-2">
        <textarea
          ref={box}
          aria-label="Chat message"
          className="field max-h-[7.5rem] min-h-[44px] min-w-0 flex-1 resize-y"
          rows={1}
          placeholder="Write a message…"
          value={draft}
          maxLength={280}
          readOnly={sending}
          onChange={(event) => write(event.target.value)}
        />
        <span className="relative">
          <button type="submit" className="btn-primary" disabled={sending || !text}>
            {sending ? "Sending…" : "Send"}
          </button>
          <SendHearts seq={sentCount} reduced={reduced} />
        </span>
      </form>
      {result === "sent" ? (
        <p role="status" className="meta text-pine">
          Sent.
        </p>
      ) : null}
      {result === "failed" ? (
        <p role="alert" className="error-text">
          Couldn’t send. Your message is still here.
        </p>
      ) : null}
    </>
  );
}
