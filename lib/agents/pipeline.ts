import { advisor, advisorMessage, type PlannedStep } from "@/lib/agents/advisor";
import { intake, intakeMessage } from "@/lib/agents/intake";
import { planner, plannerMessage } from "@/lib/agents/planner";
import type { AgentSpec } from "@/lib/agents/prompt";
import { splitter, splitterMessage } from "@/lib/agents/splitter";
import { featureNames, levelsSoFar } from "@/lib/idea/partial";
import type { AnalyzeEvent, IdeaAnalysis } from "@/lib/idea/schema";
import { redactPII } from "@/lib/pii";

/** The four agents in the order they run, one per step of the user's journey. */
export const AGENTS = [intake, splitter, planner, advisor] as const;

/**
 * Runs one agent: sends its system prompt and user message, streams text snapshots to `onText`, and
 * returns the output parsed against the agent's schema (or null if it wasn't usable). Injected so tests
 * and the fixture mode drive the same orchestration as the live model.
 */
export type AgentCall = <T>(
  spec: AgentSpec<T>,
  user: string,
  onText?: (snapshot: string) => void
) => Promise<{ output: T | null; model: string }>;

export class PipelineError extends Error {
  constructor(
    readonly code: "off_topic" | "failed" | "refused",
    message: string
  ) {
    super(message);
  }
}

const MAX_STEPS = 6;

/** A backstop for the privacy guardrail: scrub every string the agents wrote. */
function scrub<T>(value: T): T {
  if (typeof value === "string") return redactPII(value) as T;
  if (Array.isArray(value)) return value.map(scrub) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v)])) as T;
  }
  return value;
}

/**
 * Intake → Splitter → Planner → Advisor. Each agent gets only the previous agents' checked output,
 * wrapped in data tags. Progress streams out as events so the page can show each agent working.
 */
export async function runPipeline(
  idea: string,
  call: AgentCall,
  emit: (event: AnalyzeEvent) => void
): Promise<{ analysis: IdeaAnalysis; model: string }> {
  const run = async <T>(spec: AgentSpec<T>, user: string, onText?: (s: string) => void) => {
    emit({ type: "stage", agent: spec.id, status: "start" });
    const { output, model } = await call(spec, user, onText);
    if (!output) throw new PipelineError("failed", `The ${spec.name.toLowerCase()} didn’t return a usable answer. Please try again.`);
    emit({ type: "stage", agent: spec.id, status: "done" });
    return { output, model };
  };

  // 1. Intake: understand the idea, or stop if it isn't one.
  const { output: brief, model } = await run(intake, intakeMessage(idea));
  if (brief.offTopic) throw new PipelineError("off_topic", brief.offTopicReason || "That doesn’t read like a business process or tool idea.");

  // 2. Splitter: sub-features stream onto the page as they're written.
  let shown = 0;
  const showFeatures = (names: string[]) => {
    for (; shown < Math.min(names.length, MAX_STEPS); shown++) emit({ type: "feature", index: shown, name: names[shown] });
  };
  const { output: split } = await run(splitter, splitterMessage(brief), (s) => showFeatures(featureNames(s)));
  const subs = split.subFeatures.slice(0, MAX_STEPS);
  if (subs.length === 0) throw new PipelineError("failed", "The splitter agent found no steps. Try describing the work in a little more detail.");
  showFeatures(subs.map((s) => s.name));

  // 3. Planner: levels land on each sub-feature as they're decided.
  let landed = 0;
  const showLevels = (levels: string[]) => {
    for (; landed < Math.min(levels.length, subs.length); landed++) {
      emit({ type: "level", index: landed, level: levels[landed] as IdeaAnalysis["subFeatures"][number]["level"] });
    }
  };
  const { output: plan } = await run(planner, plannerMessage(brief, { subFeatures: subs }), (s) => showLevels(levelsSoFar(s)));
  const byIndex = new Map(plan.levels.map((l) => [l.index, l]));
  if (subs.some((_, i) => !byIndex.has(i))) {
    throw new PipelineError("failed", "The planner agent skipped a step. Please try again.");
  }
  const planned = subs.map((s, i) => {
    const p = byIndex.get(i)!;
    // The planner's own guardrail, enforced: a person owns a human-gated decision.
    const level = s.humanGate ? "none" : p.level;
    return { ...s, level, acceptable: p.acceptable.filter((a) => a !== level), why: p.why };
  });
  showLevels(planned.map((p) => p.level));

  // 4. Advisor: what works best overall.
  const plannedSteps: PlannedStep[] = planned.map(({ name, level, why }) => ({ name, level, why }));
  const { output: advice } = await run(advisor, advisorMessage(brief, plannedSteps));

  const analysis: IdeaAnalysis = scrub({
    offTopic: false,
    title: brief.title,
    team: brief.team,
    summary: brief.summary,
    today: brief.today,
    volume: brief.volume,
    budgetMonthly: brief.budgetMonthly,
    dataSensitivity: brief.dataSensitivity,
    subFeatures: planned,
    recommendation: advice.recommendation,
    watchOuts: advice.watchOuts.slice(0, 3),
    lesson: advice.lesson,
  });
  return { analysis, model };
}
