"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Icon } from "@/components/ui/Icon";
import { Stage } from "@/components/ui/Stage";
import { LevelPill } from "@/components/flow/LevelPill";
import type { NexEvent, NexRequest } from "@/lib/flow/schema";
import { askNex } from "@/lib/flow/stream";
import { isLevel } from "@/lib/levels";
import type { NexMoment } from "@/lib/nex";

type Done = Extract<NexEvent, { type: "done" }>;
type Failure = Extract<NexEvent, { type: "error" }>;

type StageRequest = Exclude<NexRequest, { stage: "chat" }>;

const LINES: Record<StageRequest["stage"], NexMoment> = {
  split: { emotion: "nerd", line: "Splitting your idea into sub-steps…" },
  ask: { emotion: "listen", line: "Writing a few questions for your idea…" },
  plan: { emotion: "think", line: "Working out where AI fits, step by step…" },
  stack: { emotion: "search", line: "Picking models and hosting, and pricing them…" },
  report: { emotion: "nerd", line: "Writing your report: Nex’s plan against AI everywhere…" },
};

/** What Nex is doing right now, from what has streamed in so far. */
function phase(stage: StageRequest["stage"], items: number, rows: number, searching: boolean): string {
  const done = rows ? ` (${Math.min(items, rows)} of ${rows})` : items ? ` (${items} so far)` : "";
  if (stage === "split") return items ? `Writing sub-steps${done}` : "Reading your idea";
  if (stage === "ask") return items ? `Writing questions${done}` : "Thinking about what to ask";
  if (stage === "report") return "Comparing costs, people, tech and risk";
  if (!items) return searching ? "Checking the facts on the web" : "Thinking it through";
  return stage === "plan" ? `Choosing a level for each step${done}` : `Choosing tools and pricing them${done}`;
}

/** A small spinning ring; a still dot when motion is reduced. */
function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={clsx("inline-block size-3.5 shrink-0 rounded-full border-2 border-accent/25 border-t-accent motion-safe:animate-spin", className)}
    />
  );
}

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
  request: StageRequest;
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
    askNex(
      request,
      (event) => {
        if (event.type === "search") setSearches((s) => [...s, event.query]);
        else if (event.type === "item") setItems((s) => Object.assign([...s], { [event.index]: event.label }));
        else if (event.type === "done") onDone(event);
        else if (event.type === "error") onError(event);
      },
      controller.signal
    );
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const discover = request.stage === "split" || request.stage === "ask";
  const names = discover ? items : rows;

  const filled = items.filter(Boolean).length;
  const progress = names.length && !discover ? filled / names.length : null;

  return (
    <Stage>
      <NexSays moment={LINES[request.stage]} className="mb-4" />

      {/* The loader: what Nex is doing, and a bar that fills as results land (or sweeps while waiting). */}
      <div className="mb-4" role="status" aria-live="polite">
        <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
          <Spinner />
          {phase(request.stage, filled, discover ? 0 : names.length, searches.length > 0)}…
          <span className="ml-auto font-mono text-xs font-normal text-muted">{seconds}s</span>
        </p>
        <div className="relative h-1.5 overflow-hidden rounded-full bg-accent-soft">
          {progress !== null && (
            <div className="absolute inset-y-0 left-0 rounded-full bg-accent motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${Math.max(6, progress * 100)}%` }} />
          )}
          <div className="absolute inset-y-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-accent/70 to-transparent motion-safe:animate-[sweep_1.4s_ease-in-out_infinite] motion-reduce:hidden" />
        </div>
      </div>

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
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                    <Spinner className="size-3" /> Working
                  </span>
                ))}
            </li>
          );
        })}
        {names.length === 0 && request.stage !== "report" && (
          <li className="flex items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-sm text-muted">
            <Spinner className="size-3" />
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
      <p className="mt-4 text-xs text-muted">
        Usually under a minute. Personal details like emails and phone numbers are removed before anything is sent.
      </p>
    </Stage>
  );
}
