import { z } from "zod";
import { tag, type AgentSpec } from "@/lib/agents/prompt";
import type { Level } from "@/lib/levels";

export const ArchitectSchema = z.object({
  items: z.array(
    z.object({
      index: z.number(),
      model: z.string().describe("A real, named model or service."),
      kind: z.string().describe("At most 4 words, e.g. “Small language model”."),
      when: z.string().describe("At most 20 words: what to use by default and when to switch."),
      hosting: z.string().describe("At most 8 words."),
      why: z.string().describe("At most 20 words."),
      runsPerMonth: z.number(),
      inputTokens: z.number(),
      outputTokens: z.number(),
      usdPerMillionInput: z.number(),
      usdPerMillionOutput: z.number(),
      usdPerRunOther: z.number(),
      priceNote: z.string().describe("At most 12 words: where the price comes from."),
    })
  ),
  glue: z.object({
    pattern: z.string().describe("At most 20 words."),
    tools: z.string().describe("At most 10 words."),
    why: z.string().describe("At most 20 words."),
  }),
  fixedCosts: z.array(z.object({ item: z.string(), usdPerMonth: z.number(), why: z.string().describe("At most 12 words.") })),
  summary: z.string().describe("At most 30 words."),
});
export type ArchitectOutput = z.infer<typeof ArchitectSchema>;

export const architect: AgentSpec<ArchitectOutput> = {
  id: "architect",
  name: "Architect agent",
  step: "Find the tech stack",
  role:
    "You are the Architect agent on Nex’s team. The plan already says which sub-steps of an idea need classic ML, a language model or an agent. For each of those you pick a concrete model or service, where it runs, what to use when, and its running-cost inputs. You also say how the steps are tied together. The app does the cost arithmetic from your inputs.",
  guardrails: [
    "Cover exactly the steps listed in <ai-steps>, one item each, using their index. Do not change any step’s level.",
    "Honour the answers: data location, provider rules, existing cloud, team and speed. For example, “open-source models we host ourselves” rules out closed models, and “in our country or region” needs a region-pinned service.",
    "Prefer the smallest model that does the job well. Name a bigger fallback in “when” only if hard cases need it.",
    "Prices: use the research notes. If a price is not in them, use the provider’s published list price you know and say “list price, check before buying” in priceNote. Never invent a model, service or price.",
    "Token counts are per run and should be realistic for the step (for example 2,000 input and 300 output tokens to read a one-page email). Use 0 for tokens on steps that do not use a language model, and put a per-run service price in usdPerRunOther instead.",
    "runsPerMonth is how many times this step runs a month, worked out from <volume> and the answers. A step that runs once per item inside each unit runs more (for example 30 questionnaires a month with about 150 questions each is 4,500 runs); a step that runs only for some cases runs less.",
    "Fixed costs are monthly costs that do not grow with runs (for example a vector database or a self-hosted GPU server). List at most 4, or none.",
  ],
  steps: [
    "Read <project>, <plan>, <ai-steps>, <answers>, <volume>, <budget> and <research>.",
    "For each AI step choose the model or service, its kind, hosting, and when to use what. Say why in at most 20 plain words.",
    "Fill in runsPerMonth, tokens and prices for the cost estimate.",
    "Describe the glue: how all the steps, including the non-AI ones, run together (pattern), with which tools, and why. Keep it simple: a scheduled job or a workflow tool beats an agent framework unless the plan has an agent.",
    "Add fixed costs if any, and a summary of at most 30 words that a manager understands.",
  ],
  input:
    "<project>The idea and its title.</project>\n<plan>Every sub-step with its level and whether a person checks it.</plan>\n<ai-steps>The steps that need a model, with their index.</ai-steps>\n<answers>The user’s answers, one “Topic (Lever): question answer” per line.</answers>\n<volume>How much of the idea’s work arrives each month, in its own unit.</volume>\n<budget>The monthly budget range.</budget>\n<research>The Researcher agent’s notes.</research>",
  output:
    'A JSON object: {"items": [{"index", "model", "kind", "when", "hosting", "why", "runsPerMonth", "inputTokens", "outputTokens", "usdPerMillionInput", "usdPerMillionOutput", "usdPerRunOther", "priceNote"}], "glue": {"pattern", "tools", "why"}, "fixedCosts": [{"item", "usdPerMonth", "why"}], "summary"}.',
  effort: "medium",
  schema: ArchitectSchema,
};

export interface PlannedStep {
  name: string;
  level: Level;
  personChecks: boolean;
}

export const architectMessage = (
  project: string,
  steps: PlannedStep[],
  aiIndexes: number[],
  answers: string[],
  volume: string,
  budget: string,
  research: string
) =>
  [
    tag("project", project),
    tag("plan", JSON.stringify(steps.map((s, index) => ({ index, ...s })), null, 2)),
    tag("ai-steps", JSON.stringify(aiIndexes.map((index) => ({ index, name: steps[index].name, level: steps[index].level })), null, 2)),
    tag("answers", answers.join("\n") || "None given."),
    tag("volume", volume),
    tag("budget", budget),
    tag("research", research),
  ].join("\n");
