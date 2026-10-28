"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Icon } from "@/components/ui/Icon";
import { Stage } from "@/components/ui/Stage";
import { LevelPill } from "@/components/flow/LevelPill";
import type { NexEvent, NexRequest } from "@/lib/flow/schema";
import { isLevel } from "@/lib/levels";
import type { NexMoment } from "@/lib/nex";

type Done = Extract<NexEvent, { type: "done" }>;
type Failure = Extract<NexEvent, { type: "error" }>;

/** Reads the route's stream: one JSON event per line. */
async function* readEvents(res: Response): AsyncGenerator<NexEvent> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) yield JSON.parse(line);
    if (done) break;
  }
  if (buffer.trim()) yield JSON.parse(buffer);
}

const LINES: Record<NexRequest["stage"], NexMoment> = {
  split: { emotion: "nerd", line: "Splitting your idea into sub-steps…" },
  ask: { emotion: "listen", line: "Writing a few questions for your idea…" },
  plan: { emotion: "think", line: "Working out where AI fits, step by step…" },
  stack: { emotion: "search", line: "Picking models and hosting, and pricing them…" },
};

/**
 * Runs one stage on the server and shows it working live: rows fill in as the agent writes them
 * (sub-step names, questions, levels, models), and every web search appears as it happens.
 * `rows` are the known row names for plan and stack; split and ask discover their rows from the stream.
 */
export function Working({
  request,
  rows = [],
  onDone,
  onError,
}: {
  request: NexRequest;
  rows?: string[];
  onDone: (event: Done) => void;
  onError: (event: Failure) => void;
}) {
  const [items, setItems] = useState<string[]>([]);
  const [searches, setSearches] = useState<string[]>([]);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // The request is fixed for this component's life; the parent remounts it (key) to retry.
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/nex", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const err = await res.json().catch(() => null);
          onError({ type: "error", code: err?.code ?? "failed", message: err?.message ?? "Something went wrong. Please try again." });
          return;
        }
        for await (const event of readEvents(res)) {
          if (event.type === "search") setSearches((s) => [...s, event.query]);
          else if (event.type === "item") setItems((s) => Object.assign([...s], { [event.index]: event.label }));
          else if (event.type === "done") onDone(event);
          else onError(event);
        }
      } catch {
        if (!controller.signal.aborted) {
          onError({ type: "error", code: "failed", message: "Couldn’t reach the server. Check your connection and try again." });
        }
      }
    })();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const discover = request.stage === "split" || request.stage === "ask";
  const names = discover ? items : rows;

  return (
    <Stage>
      <NexSays moment={LINES[request.stage]} className="mb-4" />
      <ul className="grid gap-1.5" aria-live="polite" aria-label="Progress">
        {names.map((name, i) => {
          const label = discover ? undefined : items[i];
          return (
            <li
              key={`${i}-${name}`}
              className="flex items-center justify-between gap-3 rounded-xl border bg-surface px-3 py-2 text-sm motion-safe:animate-[rise-in_0.35s_ease-out]"
            >
              <span className="min-w-0 truncate">{name}</span>
              {!discover &&
                (label ? (
                  <span className="shrink-0 motion-safe:animate-[rise-in_0.3s_ease-out]">
                    {isLevel(label) ? <LevelPill level={label} /> : <span className="text-xs font-semibold">{label}</span>}
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-muted">…</span>
                ))}
            </li>
          );
        })}
        {names.length === 0 && (
          <li className="rounded-xl border border-dashed px-3 py-2 text-sm text-muted">
            {request.stage === "ask" ? "Questions" : "Sub-steps"} appear here as Nex writes them.
          </li>
        )}
      </ul>

      {searches.length > 0 && (
        <ul className="mt-3 grid gap-1 text-xs text-muted" aria-label="Web searches">
          {searches.map((q, i) => (
            <li key={i} className="flex items-center gap-1.5 motion-safe:animate-[rise-in_0.3s_ease-out]">
              <Icon name="search" size={13} className="shrink-0 text-accent" />
              Searched the web: “{q}”
            </li>
          ))}
        </ul>
      )}
      <p className={clsx("mt-4 text-xs text-muted")}>
        <span className="font-mono">{seconds}s</span> · Personal details like emails and phone numbers are removed before anything is sent.
      </p>
    </Stage>
  );
}
