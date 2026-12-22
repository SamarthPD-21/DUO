"use client";

import { useState } from "react";
import { useDraftGuard } from "@/client/core/drafts";
import { EndMark } from "@/client/ui/EndMark";
import { Sheet } from "@/client/ui/Sheet";
import type { Me } from "@/shared/types";
import { ChatThread } from "./ChatThread";
import { Composer } from "./Composer";
import { useConversation } from "./useConversation";

/** The whole conversation. Messages and the draft are kept while the sheet is closed. */
export function ChatSheet({ me, open, onClose }: { me: Me; open: boolean; onClose: () => void }) {
  const conversation = useConversation(open);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  useDraftGuard(draft.trim() !== "");

  return (
    <Sheet
      open={open}
      title={`Chat with ${me.partner.nickname}`}
      titleIcon={<EndMark who={me.partner.id} className="h-3 w-3" />}
      onClose={onClose}
      busy={sending}
      variant="drawer"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 pb-[env(safe-area-inset-bottom)]">
        {conversation.loaded ? (
          <ChatThread me={me} conversation={conversation} />
        ) : (
          <div role="log" aria-label="Chat messages" className="min-h-0 flex-1">
            <p className="meta">Loading messages…</p>
          </div>
        )}
        <Composer
          draft={draft}
          onDraft={setDraft}
          sending={sending}
          onSending={setSending}
          onSend={conversation.send}
        />
        {conversation.error ? (
          <p role="alert" className="error-text">
            {conversation.error}{" "}
            <button type="button" className="btn-link" onClick={() => void conversation.refresh()}>
              Try again
            </button>
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
