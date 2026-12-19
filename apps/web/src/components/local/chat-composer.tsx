"use client";
import { useChatImages } from "@/components/chat-images";

import { useMemo, useState } from "react";
import { pendingCodexQuestions, type LocalTranscriptEntry } from "@optio/shared";
import { CodexQuestionCard } from "./codex-question-card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { ChatComposer } from "@/components/chat-box";
import { cn } from "@/lib/utils";
import { CHAT_WIDTH_PX, useChatDisplayStore } from "./chat-display-store";

/**
 * The reply box under a Local session's Chat face: what you type goes to the
 * agent's terminal as if typed there, then Enter (`\r`) submits it. Sent over
 * the REST input endpoint — the Chat face has no terminal stream open.
 * Multi-line text goes as typed. Only for a running session (the endpoint
 * 409s otherwise).
 */
export function LocalChatComposer({
  hostId,
  terminalId,
  working,
  className,
  compact = false,
  entries = [],
}: {
  hostId: string;
  terminalId: string;
  /** The agent is mid-turn: say the message will wait for it. */
  working: boolean;
  className?: string;
  compact?: boolean;
  entries?: LocalTranscriptEntry[];
}) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const images = useChatImages(sending);
  const questions = useMemo(() => pendingCodexQuestions(entries), [entries]);
  const width = useChatDisplayStore((s) => s.width);

  const send = async () => {
    if ((!value.trim() && !images.hasImages) || sending || images.busy) return;
    setSending(true);
    try {
      const text = images.hasImages ? await images.attach(value, hostId ?? null) : value;
      await api.sendLocalTerminalInput(terminalId, `${text}\r`);
      images.clear();
      setValue("");
    } catch (err) {
      toast.error("Couldn't send your message", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={cn("shrink-0 border-t border-border/60 bg-bg-card/30", className)}
      data-testid="local-chat-composer"
    >
      <div
        className={cn("mx-auto flex flex-col gap-2 px-4 @xl:px-6", compact ? "py-2" : "py-3")}
        style={{ maxWidth: CHAT_WIDTH_PX[width] ?? "none" }}
      >
        {questions.length > 0 && (
          <div className="max-h-64 overflow-y-auto space-y-2">
            {questions.map((question) => (
              <CodexQuestionCard
                hostId={hostId}
                key={question.id}
                question={question}
                terminalId={terminalId}
              />
            ))}
          </div>
        )}
        {questions.length > 0 ? (
          <div className="text-[11px] text-success" role="status">
            {questions.length === 1
              ? "1 question needs your answer"
              : `${questions.length} questions need your answers`}
          </div>
        ) : (
          working && (
            <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
              <Loader2 className="w-3 h-3 animate-spin" />
              The agent is working — your message will queue
            </div>
          )
        )}
        <ChatComposer
          images={images}
          value={value}
          onChange={setValue}
          onSend={send}
          sending={sending}
          placeholder="Reply to the agent…"
        />
        <div className="hidden @md:flex justify-between gap-2 text-[10px] text-text-muted/70">
          <span>Reply to this session</span>
          <span>Enter to send · Shift + Enter for a new line</span>
        </div>
      </div>
    </div>
  );
}
