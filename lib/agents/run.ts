import { architect, architectMessage, type PlannedStep } from "@/lib/agents/architect";
import { stringsFor } from "@/lib/agents/partial";
import { planner, plannerMessage } from "@/lib/agents/planner";
import type { AgentSpec } from "@/lib/agents/prompt";
import { questioner, questionerMessage } from "@/lib/agents/questioner";
import { researcher, researchMessage } from "@/lib/agents/researcher";
import { splitter, splitterMessage } from "@/lib/agents/splitter";
import { budgetCapOf, budgetTextOf, factLines, mistakesAreSerious, volumeOf, type Question } from "@/lib/flow/questions";
import { MAX_QUESTIONS, MAX_STEPS, type NexEvent, type NexRequest, type Source, type StageResult } from "@/lib/flow/schema";
import { usesModel } from "@/lib/levels";
import { redactPII } from "@/lib/pii";

/** The agents in the order the journey meets them. */
export const AGENTS = [splitter, questioner, researcher, planner, architect] as const;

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

/**
 * Keeps only questions the UI can ask: 2 to 4 options, one question per lever (except "other"), and
 * Nex's pick pointing at a real option.
 */
export function cleanQuestions(questions: Question[]): Question[] {
  const seen = new Set<string>();
  return questions
    .map((q) => ({ ...q, options: q.options.slice(0, 4) }))
    .filter((q) => q.options.length >= 2 && (q.lever === "other" || (!seen.has(q.lever) && seen.add(q.lever))))
    .map((q) => ({ ...q, suggested: Number.isInteger(q.suggested) && q.suggested >= 0 && q.suggested < q.options.length ? q.suggested : 0 }))
    .slice(0, MAX_QUESTIONS);
}

const projectText = (idea: string, title: string) => `Title: ${title || "(none)"}\nIdea: ${idea}`;

/** Runs one stage of the journey: split (step 2), ask (step 3), plan (step 4) or stack (step 5). */
export async function runStage(
  req: NexRequest,
  callers: Callers,
  emit: (event: NexEvent) => void
): Promise<{ result: StageResult; model: string }> {
  // Personal details are scrubbed before anything is sent to a model.
  const idea = redactPII(req.idea);

  if (req.stage === "split") {
    const { output, model } = await structured(callers, splitter, splitterMessage(idea), liveItems("name", emit, MAX_STEPS));
    if (output.offTopic) throw new AgentError("off_topic", output.offTopicReason || "That doesn’t read like a business process or tool idea.");
    if (output.steps.length === 0) throw new AgentError("failed", "Nex found no sub-steps. Try describing the work in a little more detail.");
    return { result: scrub({ title: output.title, steps: output.steps.slice(0, MAX_STEPS) }), model };
  }

  const project = projectText(idea, req.title);
  const steps = req.steps.map((s) => ({ name: redactPII(s.name), detail: redactPII(s.detail) }));

  if (req.stage === "ask") {
    const { output, model } = await structured(callers, questioner, questionerMessage(project, steps), liveItems("ask", emit, MAX_QUESTIONS));
    const questions = cleanQuestions(output.questions);
    if (questions.length < 3) throw new AgentError("failed", "Nex couldn’t write useful questions for this idea. Please try again.");
    return { result: scrub({ questions }), model };
  }

  const facts = req.facts.map((f) => ({ ...f, question: redactPII(f.question), answer: redactPII(f.answer) }));
  const lines = factLines(facts);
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
    const serious = mistakesAreSerious(facts);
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
  const volume = volumeOf(facts);
  const cap = budgetCapOf(facts);
  const budget = budgetTextOf(facts) || "Not given";
  const { output, model } = await structured(
    callers,
    architect,
    architectMessage(
      project,
      plannedSteps,
      aiIndexes,
      lines,
      volume ? `About ${volume.amount.toLocaleString("en-US")} ${volume.unit} a month` : "Not given: assume a typical volume for this kind of idea and say so in priceNote.",
      cap === null ? budget : `${budget} (at most $${cap.toLocaleString("en-US")} a month)`,
      research.notes
    ),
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
