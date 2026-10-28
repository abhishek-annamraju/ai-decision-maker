import { architect, architectMessage, type PlannedStep } from "@/lib/agents/architect";
import { stringsFor } from "@/lib/agents/partial";
import { planner, plannerMessage } from "@/lib/agents/planner";
import type { AgentSpec } from "@/lib/agents/prompt";
import { researcher, researchMessage } from "@/lib/agents/researcher";
import { splitter, splitterMessage } from "@/lib/agents/splitter";
import { NOT_SURE, answerLabel, answerLines, budgetCap, monthlyRuns, type Answers, type QuestionId } from "@/lib/flow/questions";
import {
  MAX_STEPS,
  type NexEvent,
  type NexRequest,
  type PlanResult,
  type Source,
  type SplitResult,
  type StackResult,
} from "@/lib/flow/schema";
import { usesModel } from "@/lib/levels";
import { redactPII } from "@/lib/pii";

/** The agents in the order the journey meets them. */
export const AGENTS = [splitter, researcher, planner, architect] as const;

/**
 * The model calls are injected, so tests and the fixture mode drive exactly the same orchestration as
 * the live model. `structured` returns output parsed against the agent's schema (null if unusable) and
 * streams text snapshots; `research` returns plain notes plus the pages its web searches found.
 */
export interface Callers {
  structured: <T>(spec: AgentSpec<T>, user: string, onText?: (snapshot: string) => void) => Promise<{ output: T | null; model: string }>;
  research: (spec: AgentSpec<string>, user: string, onSearch: (query: string) => void) => Promise<{ notes: string; sources: Source[] }>;
}

export class AgentError extends Error {
  constructor(
    readonly code: "off_topic" | "failed" | "refused",
    message: string
  ) {
    super(message);
  }
}

/** A backstop for the privacy guardrail: scrub every string the agents wrote. */
function scrub<T>(value: T): T {
  if (typeof value === "string") return redactPII(value) as T;
  if (Array.isArray(value)) return value.map(scrub) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v)])) as T;
  }
  return value;
}

const MAX_SOURCES = 5;

function uniqueSources(sources: Source[]): Source[] {
  const seen = new Set<string>();
  return sources.filter((s) => s.url.startsWith("https://") && !seen.has(s.url) && seen.add(s.url)).slice(0, MAX_SOURCES);
}

/** Emits each new value of `key` once, as the agent writes it. */
function liveItems(key: string, emit: (e: NexEvent) => void, max: number) {
  let shown = 0;
  return (snapshot: string) => {
    const values = stringsFor(key, snapshot);
    for (; shown < Math.min(values.length, max); shown++) emit({ type: "item", index: shown, label: values[shown] });
  };
}

async function structured<T>(callers: Callers, spec: AgentSpec<T>, user: string, onText?: (s: string) => void) {
  const { output, model } = await callers.structured(spec, user, onText);
  if (!output) throw new AgentError("failed", `The ${spec.name.toLowerCase()} didn’t return a usable answer. Please try again.`);
  return { output, model };
}

const projectText = (idea: string, title: string) => `Title: ${title || "(none)"}\nIdea: ${idea}`;

/** Runs one stage of the journey: split (step 2), plan (step 4) or stack (step 5). */
export async function runStage(
  req: NexRequest,
  callers: Callers,
  emit: (event: NexEvent) => void
): Promise<{ result: SplitResult | PlanResult | StackResult; model: string }> {
  // Personal details are scrubbed before anything is sent to a model.
  const idea = redactPII(req.idea);

  if (req.stage === "split") {
    const { output, model } = await structured(callers, splitter, splitterMessage(idea), liveItems("name", emit, MAX_STEPS));
    if (output.offTopic) throw new AgentError("off_topic", output.offTopicReason || "That doesn’t read like a business process or tool idea.");
    if (output.steps.length === 0) throw new AgentError("failed", "Nex found no sub-steps. Try describing the work in a little more detail.");
    // Only real guesses pre-select an answer; “unsure” leaves the question for the user.
    const guesses = Object.fromEntries(
      Object.entries(output.guesses).filter(([id, value]) => value !== NOT_SURE.id && answerLabel(id as QuestionId, value))
    ) as Answers;
    return { result: scrub({ title: output.title, steps: output.steps.slice(0, MAX_STEPS), guesses }), model };
  }

  const answers = cleanAnswers(req.answers);
  const lines = answerLines(answers);
  const project = projectText(idea, req.title);
  const steps = req.steps.map((s) => ({ name: redactPII(s.name), detail: redactPII(s.detail) }));
  const stepText = steps.map((s, i) => `${i + 1}. ${s.name}${s.detail ? `: ${s.detail}` : ""}`).join("\n");
  const request = `${project}\n\nSub-steps:\n${stepText}\n\nAnswers:\n${lines.join("\n")}`;
  const onSearch = (query: string) => emit({ type: "search", query });

  if (req.stage === "plan") {
    const research = await callers.research(
      researcher,
      researchMessage(request, "Which sub-steps need AI, and at what level. Search only if a rule or a limit of today’s AI is unclear."),
      onSearch
    );
    const { output, model } = await structured(callers, planner, plannerMessage(project, steps, lines, research.notes), liveItems("level", emit, steps.length));
    const byIndex = new Map(output.steps.map((s) => [s.index, s]));
    if (steps.some((_, i) => !byIndex.has(i))) throw new AgentError("failed", "The planner agent skipped a step. Please try again.");
    const serious = answers.mistakes === "serious";
    const planned = steps.map((_, i) => {
      const p = byIndex.get(i)!;
      // The planner's own guardrail, enforced: when mistakes are serious, a person checks every AI result.
      return { level: p.level, why: p.why, personChecks: p.personChecks || (serious && usesModel(p.level)) };
    });
    return { result: scrub({ steps: planned, summary: output.summary, sources: uniqueSources(research.sources) }), model };
  }

  const plannedSteps: PlannedStep[] = req.steps.map((s, i) => ({ name: steps[i].name, level: s.level, personChecks: s.personChecks }));
  const aiIndexes = plannedSteps.flatMap((s, i) => (usesModel(s.level) ? [i] : []));
  if (aiIndexes.length === 0) {
    return {
      result: {
        items: [],
        glue: { pattern: "Run the steps as a simple workflow.", tools: "Your existing workflow or integration tool", why: "No step needs a model, so there is no AI to host or pay for." },
        fixedCosts: [],
        summary: "No step needs a model, so there is no AI to run or pay for.",
        sources: [],
      },
      model: "",
    };
  }

  const research = await callers.research(
    researcher,
    researchMessage(
      `${request}\n\nLevels:\n${plannedSteps.map((s, i) => `${i + 1}. ${s.name}: ${s.level}`).join("\n")}`,
      "Current models and list prices for the steps that need classic ML, a language model or an agent, and which of them the user’s cloud offers where the data must stay."
    ),
    onSearch
  );
  const cap = budgetCap(answers);
  const budget = answerLabel("budget", answers.budget) || "Not given";
  const { output, model } = await structured(
    callers,
    architect,
    architectMessage(project, plannedSteps, aiIndexes, lines, monthlyRuns(answers), cap === null ? budget : `${budget} (at most $${cap} a month)`, research.notes),
    liveItems("model", emit, aiIndexes.length)
  );
  const wanted = new Set(aiIndexes);
  const items = output.items.filter((it, i, all) => wanted.has(it.index) && all.findIndex((o) => o.index === it.index) === i);
  if (items.length !== aiIndexes.length) throw new AgentError("failed", "The architect agent missed a step. Please try again.");
  items.sort((a, b) => a.index - b.index);
  return {
    result: scrub({ items, glue: output.glue, fixedCosts: output.fixedCosts.slice(0, 4), summary: output.summary, sources: uniqueSources(research.sources) }),
    model,
  };
}

/** Keeps only answers that name a real option (or “Not sure”) for a known question. */
function cleanAnswers(raw: Partial<Record<QuestionId, string>>): Answers {
  return Object.fromEntries(Object.entries(raw).filter(([id, value]) => answerLabel(id as QuestionId, value))) as Answers;
}
