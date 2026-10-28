"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { MissionGame } from "@/components/game/MissionGame";
import { NexSays } from "@/components/game/Nex";
import { Actions, Eyebrow, Stage, StageTitle } from "@/components/game/Stage";
import { IdeaForm } from "@/components/idea/IdeaForm";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { IdeaAnalysisSchema, type AnalyzeEvent, type IdeaAnalysis } from "@/lib/idea/schema";
import { analysisToMission, ideaId } from "@/lib/idea/toMission";
import type { Mission } from "@/lib/types";
import { useHasMounted } from "@/lib/useHasMounted";

type State =
  | { kind: "analyzing"; features: string[] }
  | { kind: "ready"; mission: Mission }
  | { kind: "error"; message: string; code: string };

const cacheKey = (idea: string) => `ai-fit-check:${ideaId(idea)}`;

// One analysis per idea per browser tab: a refresh or "back" doesn't pay for Claude twice.
function readCache(idea: string): { analysis: IdeaAnalysis; model: string } | null {
  try {
    const raw = sessionStorage.getItem(cacheKey(idea));
    if (!raw) return null;
    const { analysis, model } = JSON.parse(raw);
    const parsed = IdeaAnalysisSchema.safeParse(analysis);
    return parsed.success && typeof model === "string" ? { analysis: parsed.data, model } : null;
  } catch {
    return null;
  }
}

function writeCache(idea: string, analysis: IdeaAnalysis, model: string) {
  try {
    sessionStorage.setItem(cacheKey(idea), JSON.stringify({ analysis, model }));
  } catch {
    /* storage unavailable: fine */
  }
}

/** Reads the analyze route's stream: one JSON event per line. */
async function* readEvents(res: Response): AsyncGenerator<AnalyzeEvent> {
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

/**
 * The visitor's own idea, end to end: Claude analyses it (sub-features stream in as they're written),
 * then it becomes a mission played exactly like the authored ones. A retry remounts a fresh session.
 */
export function IdeaRun({ idea }: { idea: string }) {
  const [attempt, setAttempt] = useState(0);

  if (!idea) {
    return (
      <Stage className="mx-auto mt-6 max-w-2xl">
        <NexSays moment={{ emotion: "listen", line: "What would you like to check? One sentence is plenty." }} className="mb-5" />
        <IdeaForm size="page" />
      </Stage>
    );
  }

  return <IdeaSession key={`${idea}#${attempt}`} idea={idea} onRetry={() => setAttempt((a) => a + 1)} />;
}

function IdeaSession({ idea, onRetry }: { idea: string; onRetry: () => void }) {
  const mounted = useHasMounted();
  // sessionStorage exists only in the browser, so the cache is read after hydration.
  const cached = useMemo(() => (mounted ? readCache(idea) : null), [mounted, idea]);
  const cachedMission = useMemo(
    () => (cached ? analysisToMission(cached.analysis, idea, cached.model) : null),
    [cached, idea]
  );
  const [state, setState] = useState<State>({ kind: "analyzing", features: [] });

  useEffect(() => {
    if (!mounted || cached) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ idea }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const err = await res.json().catch(() => null);
          setState({ kind: "error", code: err?.code ?? "failed", message: err?.message ?? "Something went wrong. Please try again." });
          return;
        }
        for await (const event of readEvents(res)) {
          if (event.type === "feature") {
            setState((s) => (s.kind === "analyzing" ? { ...s, features: [...s.features, event.name] } : s));
          } else if (event.type === "done") {
            writeCache(idea, event.analysis, event.model);
            setState({ kind: "ready", mission: analysisToMission(event.analysis, idea, event.model) });
          } else {
            setState({ kind: "error", code: event.code, message: event.message });
          }
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setState({ kind: "error", code: "failed", message: "Couldn’t reach the server. Check your connection and try again." });
      }
    })();
    return () => controller.abort();
  }, [mounted, cached, idea]);

  if (cachedMission) return <MissionGame mission={cachedMission} />;
  if (state.kind === "ready") return <MissionGame mission={state.mission} />;

  if (state.kind === "error") {
    const noKey = state.code === "not_configured";
    return (
      <Stage className="mx-auto mt-6 max-w-2xl">
        <NexSays moment={{ emotion: state.code === "off_topic" ? "confused" : "sad", line: state.message }} className="mb-5" />
        <p className="mb-4 rounded-xl border bg-surface-2 px-3 py-2 text-sm">
          <span className="font-semibold">Your idea:</span> {idea}
        </p>
        {!noKey && <IdeaForm initial={idea} size="page" />}
        <Actions>
          {!noKey && state.code !== "off_topic" && <Button onClick={onRetry}>Try again</Button>}
          <Link
            href="/#missions"
            className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold transition hover:border-accent"
          >
            Play a ready-made mission
          </Link>
        </Actions>
      </Stage>
    );
  }

  return <Analyzing idea={idea} features={state.features} />;
}

const STEPS = ["Tell your idea", "Split it into sub-features", "Plan the level for each", "Let AI tell what works best"];

/** The live "video": the idea, then sub-features appearing as Claude writes them, with elapsed time. */
function Analyzing({ idea, features }: { idea: string; features: string[] }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  // Step 1 (the idea) is done; Claude is on step 2 while sub-features stream in.
  const active = 1;

  return (
    <Stage className="mx-auto mt-6 max-w-2xl">
      <NexSays
        moment={
          features.length === 0
            ? { emotion: "think", line: "Claude is reading your idea…" }
            : { emotion: "nerd", line: `Splitting it up: ${features.length} sub-feature${features.length === 1 ? "" : "s"} so far.` }
        }
        className="mb-5"
      />
      <Eyebrow>
        Analysing with Claude · <span className="font-mono normal-case">{seconds}s</span>
      </Eyebrow>
      <StageTitle>{idea}</StageTitle>

      <ol className="mt-5 grid gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={clsx(
              "flex items-center gap-2 text-sm",
              i < active ? "text-success" : i === active ? "font-semibold text-foreground" : "text-muted"
            )}
          >
            <span
              aria-hidden="true"
              className={clsx(
                "grid size-5 place-items-center rounded-full border-2 text-[0.65rem] font-bold",
                i < active ? "border-success bg-success text-surface" : "border-current"
              )}
            >
              {i < active ? <Icon name="check" size={11} strokeWidth={3} /> : i + 1}
            </span>
            {s}
            {i === active && <span className="motion-safe:animate-pulse text-muted">…</span>}
          </li>
        ))}
      </ol>

      <ul className="mt-5 grid gap-1.5" aria-live="polite" aria-label="Sub-features found so far">
        {features.map((f) => (
          <li
            key={f}
            className="flex items-center gap-2 rounded-xl border bg-surface px-3 py-2 text-sm motion-safe:animate-[rise-in_0.35s_ease-out]"
          >
            <span className="h-2 w-2 rounded-full bg-tier-automation" aria-hidden="true" />
            {f}
          </li>
        ))}
        {features.length === 0 && (
          <li className="rounded-xl border border-dashed px-3 py-2 text-sm text-muted">Sub-features will appear here as Claude writes them.</li>
        )}
      </ul>
      <p className="mt-4 text-xs text-muted">Usually 20 to 60 seconds. Personal details like emails and phone numbers are removed before your idea is sent.</p>
    </Stage>
  );
}
