"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import { cn } from "@/lib/client/theme";
import { SendIcon } from "@/components/icons";
import { ErrorNote, StatusNote } from "@/components/ui";

const PRESETS = ["Proud of you", "One more problem?", "We have got this"];

export function CheerComposer({ partnerName }: { partnerName: string }) {
  const [message, setMessage] = useState("");
  const [custom, setCustom] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const send = useAsyncAction();

  async function handleSend() {
    const trimmed = message.trim();
    if (!trimmed || send.pending) return;
    setNotice(null);
    await send.run(async () => {
      await api.sendCheer(trimmed);
      setMessage("");
      setCustom(false);
      setNotice("Sent.");
    });
  }

  const showTextarea = custom || (message.length > 0 && !PRESETS.includes(message));

  return (
    <section aria-labelledby="cheer-heading">
      <h2 id="cheer-heading" className="font-display text-lg font-semibold">Send {partnerName} a cheer</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.map((cheer) => (
          <button
            key={cheer}
            type="button"
            className={cn("chip min-h-11", message === cheer && "chip-active")}
            aria-pressed={message === cheer}
            onClick={() => {
              setMessage(cheer);
              setCustom(false);
              setNotice(null);
            }}
          >
            {cheer}
          </button>
        ))}
        <button
          type="button"
          className={cn("chip min-h-11", showTextarea && "chip-active")}
          aria-pressed={showTextarea}
          aria-controls="cheer-custom"
          onClick={() => setCustom((open) => !open)}
        >
          Write your own
        </button>
      </div>

      {showTextarea ? (
        <div id="cheer-custom" className="mt-3">
          <label htmlFor="cheer-message" className="sr-only">
            Cheer message
          </label>
          <textarea
            id="cheer-message"
            rows={3}
            maxLength={280}
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              setNotice(null);
            }}
            placeholder={`Tell ${partnerName} what you noticed today`}
            className="field resize-y"
            data-testid="cheer-textarea"
          />
          <p className="tabular mt-1.5 text-right text-xs text-muted">{message.length}/280</p>
        </div>
      ) : null}

      {send.error ? (
        <div className="mt-3">
          <ErrorNote message={send.error} onDismiss={send.reset} />
        </div>
      ) : null}
      <div className="mt-3">
        <StatusNote message={notice} />
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          className="btn-primary"
          onClick={handleSend}
          disabled={send.pending || message.trim().length === 0}
          data-testid="cheer-send"
        >
          <SendIcon size={15} />
          {send.pending ? "Sending" : "Send"}
        </button>
      </div>
    </section>
  );
}
