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
import { AGENTS } from "@/lib/agents/pipeline";
import { tierName } from "@/lib/catalog";
import { IdeaAnalysisSchema, type AgentId, type AnalyzeEvent, type IdeaAnalysis } from "@/lib/idea/schema";
import { TIER_CLASSES } from "@/lib/theme";
import { analysisToMission, ideaId } from "@/lib/idea/toMission";
import type { Mission, TierId } from "@/lib/types";
import { useHasMounted } from "@/lib/useHasMounted";

interface Progress {
  agents: Partial<Record<AgentId, "start" | "done">>;
  features: string[];
  levels: (TierId | undefined)[];
}

type State =
  | ({ kind: "analyzing" } & Progress)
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
 * The visitor's own idea, end to end: Nex's four agents plan it (progress streams in as they work),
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
  const [state, setState] = useState<State>({ kind: "analyzing", agents: {}, features: [], levels: [] });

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
          if (event.type === "stage") {
            setState((s) => (s.kind === "analyzing" ? { ...s, agents: { ...s.agents, [event.agent]: event.status } } : s));
          } else if (event.type === "feature") {
            setState((s) => (s.kind === "analyzing" ? { ...s, features: [...s.features, event.name] } : s));
          } else if (event.type === "level") {
            setState((s) => {
              if (s.kind !== "analyzing") return s;
              const levels = [...s.levels];
              levels[event.index] = event.level;
              return { ...s, levels };
            });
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

  return <Analyzing idea={idea} progress={state} />;
}

const NEX_LINES: Record<AgentId, string> = {
  intake: "Reading your idea and writing a short brief…",
  splitter: "Splitting it into sub-features…",
  planner: "Planning the right level of AI for each one…",
  advisor: "Working out what works best overall…",
};

/**
 * The live "video": each agent's step lights up as it works, sub-features stream in from the splitter
 * agent, and levels land on them from the planner agent.
 */
function Analyzing({ idea, progress }: { idea: string; progress: Progress }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const working = AGENTS.find((a) => progress.agents[a.id] === "start");

  return (
    <Stage className="mx-auto mt-6 max-w-2xl">
      <NexSays
        moment={{
          emotion: working?.id === "planner" ? "idea" : working?.id === "splitter" ? "nerd" : "think",
          line: working ? NEX_LINES[working.id] : "Getting started…",
        }}
        className="mb-5"
      />
      <Eyebrow>
        Nex is planning your project’s AI · <span className="font-mono normal-case">{seconds}s</span>
      </Eyebrow>
      <StageTitle>{idea}</StageTitle>

      <ol className="mt-5 grid gap-2 sm:grid-cols-2" aria-label="Progress">
        {AGENTS.map((a, i) => {
          const status = progress.agents[a.id];
          return (
            <li
              key={a.id}
              className={clsx(
                "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors",
                status === "start" && "border-accent bg-accent-soft",
                status === "done" && "border-success/40"
              )}
            >
              <span
                aria-hidden="true"
                className={clsx(
                  "grid size-6 shrink-0 place-items-center rounded-full border-2 text-[0.7rem] font-bold",
                  status === "done" ? "border-success bg-success text-surface" : status === "start" ? "border-accent text-accent" : "border-border text-muted"
                )}
              >
                {status === "done" ? <Icon name="check" size={12} strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={clsx("block font-semibold leading-tight", !status && "text-muted")}>{a.step}</span>
                <span className="block text-xs text-muted">
                  {a.name}
                  {status === "start" ? " · working" : status === "done" ? " · done" : ""}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <ul className="mt-5 grid gap-1.5" aria-live="polite" aria-label="Sub-features found so far">
        {progress.features.map((f, i) => {
          const level = progress.levels[i];
          return (
            <li
              key={`${i}-${f}`}
              className="flex items-center justify-between gap-2 rounded-xl border bg-surface px-3 py-2 text-sm motion-safe:animate-[rise-in_0.35s_ease-out]"
            >
              <span className="min-w-0 truncate">{f}</span>
              {level ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold motion-safe:animate-[rise-in_0.3s_ease-out]">
                  <span className={clsx("h-2 w-4 rounded-full", TIER_CLASSES[level].solid)} aria-hidden="true" />
                  {tierName(level)}
                </span>
              ) : (
                <span className="shrink-0 text-xs text-muted">{progress.agents.planner ? "Planning…" : ""}</span>
              )}
            </li>
          );
        })}
        {progress.features.length === 0 && (
          <li className="rounded-xl border border-dashed px-3 py-2 text-sm text-muted">Sub-features will appear here as Nex works.</li>
        )}
      </ul>
      <p className="mt-4 text-xs text-muted">
        Four agents, one per step. Usually a minute or two. Personal details like emails and phone numbers are removed before your idea is sent.
      </p>
    </Stage>
  );
}
