"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { CHAT_MESSAGE_MAX, CHAT_TURNS_MAX } from "@/lib/flow/schema";
import { askNex } from "@/lib/flow/stream";
import type { ChatMessage } from "@/lib/agents/run";
import type { ChatChange } from "@/lib/flow/schema";

/** The "Ask Nex" toggle on a card. */
export function AskNexButton({ open, onClick, controls }: { open: boolean; onClick: () => void; controls: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-controls={controls}
      className={clsx(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs font-semibold transition",
        open ? "border-accent bg-accent-soft text-accent" : "bg-surface hover:border-accent hover:text-accent"
      )}
    >
      <Image src="/nex/talk.webp" alt="" width={24} height={24} className="size-6 rounded-full bg-accent-soft object-contain" />
      {open ? "Close chat" : "Ask Nex"}
    </button>
  );
}

type Turn = ChatMessage & { change?: ChatChange | null; applied?: boolean };

/**
 * A short chat with Nex about one card. Stays mounted while hidden, so closing and reopening keeps the
 * conversation. Replies stream in. When Nex proposes a change (another level on the plan, another tool
 * on the stack) it appears under the reply, and only the user's Apply changes the card.
 */
export function AskNexPanel({
  id,
  open,
  idea,
  title,
  mode,
  context,
  starters,
  onApply,
}: {
  id: string;
  open: boolean;
  idea: string;
  title: string;
  mode: "plan" | "stack";
  /** The card, in words, sent with every question. */
  context: string;
  starters: string[];
  onApply: (change: ChatChange) => void;
}) {
  const [messages, setMessages] = useState<Turn[]>([]);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const busy = streaming !== null;

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const send = (text: string) => {
    const content = text.trim().slice(0, CHAT_MESSAGE_MAX);
    if (!content || busy) return;
    const next: Turn[] = [...messages, { role: "user", content }];
    setMessages(next);
    setDraft("");
    setError(null);
    setStreaming("");
    // Keep the request short: the latest turns, starting with a user turn.
    let recent = next.slice(-CHAT_TURNS_MAX).map(({ role, content }) => ({ role, content }));
    if (recent[0].role === "assistant") recent = recent.slice(1);
    askNex({ stage: "chat", idea, title, mode, context, messages: recent }, (event) => {
      if (event.type === "delta") setStreaming((s) => (s ?? "") + event.text);
      else if (event.type === "done" && "reply" in event.result) {
        const { reply, change } = event.result;
        setMessages((m) => [...m, { role: "assistant", content: reply, change }]);
        setStreaming(null);
      } else if (event.type === "error") {
        setError(event.message);
        setStreaming(null);
      }
    });
  };

  return (
    <div id={id} hidden={!open} className="mt-3 border-t pt-3">
      <ul className="grid gap-2" aria-live="polite" aria-label="Chat with Nex">
        {messages.length === 0 && !busy && (
          <li className="flex items-start gap-2 text-sm">
            <Image src="/nex/idle.webp" alt="" width={28} height={28} className="size-7 shrink-0 object-contain" />
            <span className="rounded-2xl rounded-tl-md bg-accent-soft px-3 py-2">Ask me anything about this card.</span>
          </li>
        )}
        {messages.map((m, i) => (
          <li key={i} className={clsx("flex items-start gap-2 text-sm", m.role === "user" && "justify-end")}>
            {m.role === "assistant" && <Image src="/nex/talk.webp" alt="" width={28} height={28} className="size-7 shrink-0 object-contain" />}
            <span className={clsx("max-w-[85%] rounded-2xl px-3 py-2", m.role === "user" ? "rounded-tr-md bg-accent text-accent-contrast" : "rounded-tl-md bg-accent-soft")}>
              <span className="sr-only">{m.role === "user" ? "You: " : "Nex: "}</span>
              {m.content}
              {m.change && (
                <span className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-surface px-2.5 py-2">
                  <Icon name="edit" size={14} className="shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 font-semibold">{m.change.summary}</span>
                  {m.applied ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                      <Icon name="check" size={12} strokeWidth={3} /> Applied
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onApply(m.change!);
                        setMessages((all) => all.map((x, j) => (j === i ? { ...x, applied: true } : x)));
                      }}
                      className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-contrast transition hover:bg-accent/90"
                    >
                      Apply change
                    </button>
                  )}
                </span>
              )}
            </span>
          </li>
        ))}
        {busy && (
          <li className="flex items-start gap-2 text-sm">
            <Image src="/nex/think.webp" alt="" width={28} height={28} className="size-7 shrink-0 object-contain" />
            <span className="max-w-[85%] rounded-2xl rounded-tl-md bg-accent-soft px-3 py-2">
              {streaming || <span className="text-muted">Thinking…</span>}
            </span>
          </li>
        )}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      {messages.length === 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {starters.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => send(s)}
              className="rounded-full border bg-surface px-2.5 py-1 text-xs transition hover:border-accent hover:text-accent disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <label htmlFor={`${id}-input`} className="sr-only">
          Ask Nex about this card
        </label>
        <input
          id={`${id}-input`}
          ref={input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={CHAT_MESSAGE_MAX}
          placeholder="Ask about this step…"
          className="min-h-10 min-w-0 flex-1 rounded-full border bg-surface px-3.5 text-sm outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          aria-label="Send"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-contrast transition hover:bg-accent/90 disabled:opacity-50"
        >
          <Icon name="send" size={16} />
        </button>
      </form>
    </div>
  );
}
