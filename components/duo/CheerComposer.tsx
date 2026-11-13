"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { useAsyncAction } from "@/lib/client/hooks/useAsyncAction";
import { cn } from "@/lib/client/theme";
import { SendIcon, SparklesIcon } from "@/components/icons";
import {
  ErrorNote,
  SectionCard,
  SectionHeader,
  StatusNote,
} from "@/components/ui";

const QUICK_CHEERS = [
  "Proud of you 💪",
  "One more pomodoro?",
  "We're doing this together ❤️",
  "Saw your progress. Let's gooo 🚀",
  "Rest is part of the plan too 🌙",
];

export function CheerComposer({ partnerName }: { partnerName: string }) {
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const send = useAsyncAction();

  async function handleSend() {
    const trimmed = message.trim();
    if (!trimmed || send.pending) return;
    setNotice(null);
    await send.run(async () => {
      await api.sendCheer(trimmed);
      setMessage("");
      setNotice(`Cheer delivered to ${partnerName}. ❤️`);
    });
  }

  return (
    <SectionCard>
      <SectionHeader
        icon={<SendIcon size={17} />}
        title={`Send a cheer to ${partnerName}`}
        hint="Cheap to send. Illegal to underestimate."
      />

      <div className="flex flex-wrap gap-2">
        {QUICK_CHEERS.map((cheer) => (
          <button
            key={cheer}
            type="button"
            className={cn("chip", message === cheer && "chip-active")}
            aria-pressed={message === cheer}
            onClick={() => setMessage(cheer)}
          >
            {cheer}
          </button>
        ))}
      </div>

      <div className="mt-3">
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
          placeholder={`Tell ${partnerName} what you noticed today…`}
          className="field resize-y"
          data-testid="cheer-textarea"
        />
        <div className="mt-1.5 flex items-center justify-between text-2xs text-faint">
          <span>Specific beats generic. You know them.</span>
          <span className="tabular-nums">{message.length}/280</span>
        </div>
      </div>

      {send.error ? (
        <div className="mt-3">
          <ErrorNote message={send.error} onDismiss={send.reset} />
        </div>
      ) : null}
      {notice ? (
        <div className="mt-3">
          <StatusNote message={notice} />
        </div>
      ) : null}

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          className="btn-primary"
          onClick={handleSend}
          disabled={send.pending || message.trim().length === 0}
          data-testid="cheer-send"
        >
          <SparklesIcon size={15} />
          {send.pending ? "Sending…" : "Send cheer"}
        </button>
      </div>
    </SectionCard>
  );
}
