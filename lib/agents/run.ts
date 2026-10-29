import { architect, architectMessage, type PlannedStep } from "@/lib/agents/architect";
import { partialString, stringsFor } from "@/lib/agents/partial";
import { guide, guideOpening } from "@/lib/agents/guide";
import { planner, plannerMessage } from "@/lib/agents/planner";
import type { AgentSpec } from "@/lib/agents/prompt";
import { questioner, questionerMessage } from "@/lib/agents/questioner";
import { reporter, reporterMessage } from "@/lib/agents/reporter";
import { researcher, researchMessage } from "@/lib/agents/researcher";
import { splitter, splitterMessage } from "@/lib/agents/splitter";
import { cleanRatings, ratingLines } from "@/lib/flow/factors";
import { SINGLE_CHOICE_LEVERS, budgetCapOf, budgetTextOf, factLines, mistakesAreSerious, volumeOf, type Question } from "@/lib/flow/questions";
import { MAX_QUESTIONS, MAX_STEPS, type NexEvent, type NexRequest, type Source, type StageResult } from "@/lib/flow/schema";
import { usesModel } from "@/lib/levels";
import { redactPII } from "@/lib/pii";

/** The agents in the order the journey meets them. */
export const AGENTS = [splitter, questioner, researcher, planner, architect, guide, reporter] as const;

/**
 * The model calls are injected, so tests and the fixture mode drive exactly the same orchestration as
 * the live model. `structured` takes one user message (or a conversation), returns output parsed against
 * the agent's schema (null if unusable) and streams text snapshots; `research` returns plain notes plus
 * the pages its web searches found.
 */
export interface Callers {
  structured: <T>(
    spec: AgentSpec<T>,
    user: string | ChatMessage[],
    onText?: (snapshot: string) => void
  ) => Promise<{ output: T | null; model: string }>;
  research: (spec: AgentSpec<string>, user: string, onSearch: (query: string) => void) => Promise<{ notes: string; sources: Source[] }>;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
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

/**
 * Emits the first `key` value inside each item of a list as the agent writes it (for example the first
 * option's model of each step), splitting the partial JSON at every `"index":`.
 */
function liveFirstOf(key: string, emit: (e: NexEvent) => void, max: number) {
  let shown = 0;
  return (snapshot: string) => {
    const parts = snapshot.split(/"index"\s*:/).slice(1);
    for (; shown < Math.min(parts.length, max); shown++) {
      const [first] = stringsFor(key, parts[shown]);
      if (first === undefined) return;
      emit({ type: "item", index: shown, label: first });
    }
  };
}

/** Streams the growing `reply` of a half-written JSON answer as deltas. */
function liveReply(emit: (e: NexEvent) => void) {
  let sent = "";
  return (snapshot: string) => {
    const text = partialString("reply", snapshot);
    if (text.length > sent.length && text.startsWith(sent)) {
      emit({ type: "delta", text: text.slice(sent.length) });
      sent = text;
    }
  };
}

async function structured<T>(callers: Callers, spec: AgentSpec<T>, user: string | ChatMessage[], onText?: (s: string) => void) {
  const { output, model } = await callers.structured(spec, user, onText);
  if (!output) throw new AgentError("failed", `The ${spec.name.toLowerCase()} didn’t return a usable answer. Please try again.`);
  return { output, model };
}

/**
 * Keeps only questions the UI can ask: 2 to 4 options, one question per lever (except "other"), single
 * choice where an answer must give one number, and Nex's pick pointing at real options.
 */
export function cleanQuestions(questions: Question[]): Question[] {
  const seen = new Set<string>();
  return questions
    .map((q) => ({ ...q, options: q.options.slice(0, 4) }))
    .filter((q) => q.options.length >= 2 && (q.lever === "other" || (!seen.has(q.lever) && seen.add(q.lever))))
    .map((q) => {
      const multi = q.multi && !SINGLE_CHOICE_LEVERS.includes(q.lever);
      const valid = [...new Set(q.suggested)].filter((i) => Number.isInteger(i) && i >= 0 && i < q.options.length);
      const suggested = valid.length ? (multi ? valid.sort((a, b) => a - b) : valid.slice(0, 1)) : [0];
      return { ...q, multi, suggested };
    })
    .slice(0, MAX_QUESTIONS);
}

const projectText = (idea: string, title: string) => `Title: ${title || "(none)"}\nIdea: ${idea}`;

/** Runs one stage of the journey: split (step 2), ask (step 3), plan (step 4), stack (step 5), report (step 6) or an Ask Nex chat. */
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
    return { result: scrub({ title: output.title, about: output.about, steps: output.steps.slice(0, MAX_STEPS) }), model };
  }

  const project = projectText(idea, req.title);

  if (req.stage === "chat") {
    // The card is data, so it travels inside tags in the first user turn; replies are scrubbed too.
    const messages: ChatMessage[] = req.messages.map((m, i) => ({
      role: m.role,
      content: i === 0 ? guideOpening(`${project}\n\n${redactPII(req.context)}`, redactPII(m.content)) : redactPII(m.content),
    }));
    const { output, model } = await structured(callers, guide, messages, liveReply(emit));
    // A change must fit the card it is on: a level on the plan, a complete tool on the stack.
    const change = output.change && (req.mode === "plan" ? output.change.level : output.change.tool) ? output.change : null;
    const clean = change && {
      summary: change.summary,
      level: req.mode === "plan" ? change.level : null,
      tool: req.mode === "stack" ? change.tool : null,
    };
    return { result: scrub({ reply: output.reply.trim(), change: clean }), model };
  }

  if (req.stage === "report") {
    const facts = req.facts.map((f) => ({ ...f, question: redactPII(f.question), answer: redactPII(f.answer) }));
    const steps = req.steps.map((s, index) => ({ index, ...s, name: redactPII(s.name) }));
    const { output, model } = await structured(
      callers,
      reporter,
      reporterMessage(project, steps, req.totals, req.compliance.map(redactPII), factLines(facts))
    );
    if (output.dimensions.length === 0) throw new AgentError("failed", "The reporter agent didn’t compare anything. Please try again.");
    // One line per planned step, in order; a step the agent skipped just has no extra words.
    const byIndex = new Map(output.steps.map((s) => [s.index, s]));
    return {
      result: scrub({
        verdict: output.verdict,
        headline: output.headline,
        subline: output.subline,
        caution: output.caution,
        nexLine: output.nexLine,
        steps: steps.map((_, i) => ({ index: i, what: byIndex.get(i)?.what ?? "", review: byIndex.get(i)?.review ?? "" })),
        dimensions: output.dimensions.slice(0, 8),
        bottomLine: output.bottomLine,
        risks: output.risks.slice(0, 3),
        plan: output.plan.slice(0, 3).map((p) => ({ ...p, tasks: p.tasks.slice(0, 3) })),
        assumptions: output.assumptions.slice(0, 3),
      }),
      model,
    };
  }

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
    const { output, model } = await structured(callers, planner, plannerMessage(project, steps, lines, research.notes), liveFirstOf("level", emit, steps.length));
    const byIndex = new Map(output.steps.map((s) => [s.index, s]));
    if (steps.some((_, i) => !byIndex.has(i))) throw new AgentError("failed", "The planner agent skipped a step. Please try again.");
    const serious = mistakesAreSerious(facts);
    const planned = steps.map((_, i) => {
      const p = byIndex.get(i)!;
      // The planner's own guardrail, enforced: when mistakes are serious, a person checks every AI result.
      const alternatives = p.alternatives.filter((a, k, all) => a.level !== p.level && all.findIndex((b) => b.level === a.level) === k).slice(0, 2);
      const factors = p.factors.filter((f) => f.label.trim()).slice(0, 4);
      return { level: p.level, why: p.why, personChecks: p.personChecks || (serious && usesModel(p.level)), tag: p.tag, example: p.example, icon: p.icon, alternatives, factors };
    });
    return {
      result: scrub({
        steps: planned,
        factors: cleanRatings(output.factors, facts),
        summary: output.summary,
        answersSummary: output.answersSummary,
        sources: uniqueSources(research.sources),
      }),
      model,
    };
  }

  const plannedSteps: PlannedStep[] = req.steps.map((s, i) => ({ name: steps[i].name, level: s.level, personChecks: s.personChecks }));
  const research = await callers.research(
    researcher,
    researchMessage(
      `${request}\n\nLevels:\n${plannedSteps.map((s, i) => `${i + 1}. ${s.name}: ${s.level}`).join("\n")}`,
      "Current models, tools and list prices for these steps (above all those that need classic ML, a language model or an agent), and which of them the user’s cloud offers where the data must stay."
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
      lines,
      ratingLines(req.factors),
      volume ? `About ${volume.amount.toLocaleString("en-US")} ${volume.unit} a month` : "Not given: assume a typical volume for this kind of idea and say so in priceNote.",
      cap === null ? budget : `${budget} (at most $${cap.toLocaleString("en-US")} a month)`,
      research.notes
    ),
    liveFirstOf("model", emit, plannedSteps.length)
  );
  const items = output.items
    .filter((it, i, all) => it.index >= 0 && it.index < plannedSteps.length && it.options.length > 0 && all.findIndex((o) => o.index === it.index) === i)
    .map((it) => {
      const options = it.options.slice(0, 3);
      return { ...it, options, recommended: Number.isInteger(it.recommended) && it.recommended >= 0 && it.recommended < options.length ? it.recommended : 0 };
    });
  if (items.length !== plannedSteps.length) throw new AgentError("failed", "The architect agent missed a step. Please try again.");
  items.sort((a, b) => a.index - b.index);
  const compliance = output.compliance
    .filter((c) => c.name.trim())
    .slice(0, 5)
    .map((c) => ({ ...c, steps: [...new Set(c.steps)].filter((i) => Number.isInteger(i) && i >= 0 && i < plannedSteps.length).sort((a, b) => a - b) }));
  return {
    result: scrub({
      items,
      glue: output.glue,
      fixedCosts: output.fixedCosts.slice(0, 4),
      compliance,
      summary: output.summary,
      sources: uniqueSources(research.sources),
    }),
    model,
  };
}
