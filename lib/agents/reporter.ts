import { z } from "zod";
import { tag, type AgentSpec } from "@/lib/agents/prompt";

/** The verdicts a report can reach. Labels, not scores: the reasons travel with them. */
export const VERDICTS = ["pilot", "safeguards", "rethink", "no-ai"] as const;

export const ReporterSchema = z.object({
  verdict: z.enum(VERDICTS),
  headline: z.string().describe("At most 12 words."),
  subline: z.string().describe("At most 28 words."),
  caution: z.string().describe("At most 14 words."),
  nexLine: z.string().describe("At most 22 words."),
  steps: z.array(
    z.object({
      index: z.number(),
      what: z.string().describe("At most 16 words."),
      review: z.string().describe("At most 12 words, or empty."),
    })
  ),
  dimensions: z.array(
    z.object({
      name: z.string().describe("At most 3 words."),
      nex: z.string().describe("At most 14 words."),
      hasty: z.string().describe("At most 14 words."),
      better: z.enum(["nex", "hasty", "same"]),
    })
  ),
  bottomLine: z.string().describe("At most 25 words."),
  risks: z.array(
    z.object({
      title: z.string().describe("At most 5 words."),
      risk: z.string().describe("At most 18 words."),
      action: z.string().describe("At most 18 words."),
      consider: z.string().describe("At most 14 words."),
    })
  ),
  plan: z.array(
    z.object({
      when: z.string().describe("“Week 1”, “Weeks 2–3” or “Week 4”."),
      goal: z.string().describe("At most 6 words."),
      tasks: z.array(z.string().describe("At most 12 words.")),
    })
  ),
  assumptions: z.array(z.string().describe("At most 16 words.")),
});
export type ReporterOutput = z.infer<typeof ReporterSchema>;

/** The dimensions every report compares, in this order. */
export const REPORT_DIMENSIONS = ["Running cost", "Build effort", "Maintenance", "Risk & errors", "Data & compliance", "People & oversight", "Vendor lock-in"];

/**
 * The Reporter agent writes the closing report: a verdict, what each step does, Nex's plan against the
 * hasty "AI everywhere" approach, the risks to settle before shipping and a first-30-days plan. The
 * money is computed by the app and handed over as data; the agent explains it.
 */
export const reporter: AgentSpec<ReporterOutput> = {
  id: "reporter",
  name: "Reporter agent",
  step: "Generate the report",
  role:
    "You are the Reporter agent on Nex’s team. You write a short, decision-ready report for a manager about one idea: a verdict, what each step of Nex’s plan does, how it compares with the hasty approach of putting AI everywhere, what to get right before shipping, and a proposed first 30 days. You make the trade-offs clear enough to decide on.",
  guardrails: [
    "Use the costs exactly as given in <steps> and <totals>. Never compute, round differently or invent figures, and never give a score or a percentage of your own; refer to costs in words (for example “about a tenth of the cost”).",
    "Never invent benchmarks, accuracy rates, time savings or customer results. Say what is an estimate or an assumption.",
    "Be precise about what tools do: similarity search and embeddings find likely matches, they do not confirm them; a language model drafts, a person approves where <steps> says a person checks.",
    "Be fair. Where AI everywhere is genuinely better (for example faster to demo, or one vendor to manage), say so and mark it better.",
    "Write for a non-technical manager: plain words, no jargon, no hype.",
    `Compare exactly these dimensions, in this order: ${REPORT_DIMENSIONS.join(", ")}.`,
  ],
  steps: [
    "Read <project>, <steps>, <totals>, <compliance> and <answers>.",
    "Choose the verdict: pilot (ready to pilot as planned), safeguards (pilot, but only with the safeguards you name), rethink (the idea needs changing before building), or no-ai (it works best with no model at all).",
    "Write the headline (at most 12 words, the main finding), the subline (at most 28 words: what Nex recommends and why), the caution (the single biggest thing to get right, at most 14 words) and nexLine (what Nex would say to the manager, first person, at most 22 words).",
    "For every step in <steps>, using its index, say what happens in at most 16 words, and in review who checks the result and when (at most 12 words), or leave review empty when nobody needs to.",
    "For each dimension, say in at most 14 words how Nex’s plan and AI everywhere compare, and which is better (or the same). Then a bottomLine of at most 25 words with the honest trade-off.",
    "List exactly 3 risks to settle before shipping, most important first: a title, the risk, one concrete action and one thing to consider. Draw on <compliance> and the answers.",
    "Propose a first 30 days in exactly 3 stages (“Week 1”, “Weeks 2–3”, “Week 4”), each with a goal and 2 to 3 tasks, ending with a decision on whether to go on.",
    "List up to 3 assumptions the plan rests on (for example the volume or the prices used).",
  ],
  input:
    "<project>The idea and its title.</project>\n<steps>JSON: each step with its index, level, the chosen tool, where it runs, whether a person checks it and its monthly cost, plus the AI-everywhere tool and its monthly cost.</steps>\n<totals>Monthly totals for both approaches and the budget.</totals>\n<compliance>The laws and standards that likely apply, one per line.</compliance>\n<answers>The user’s answers, one per line.</answers>",
  output:
    'A JSON object: {"verdict": "pilot" | "safeguards" | "rethink" | "no-ai", "headline": string, "subline": string, "caution": string, "nexLine": string, "steps": [{"index": number, "what": string, "review": string}], "dimensions": [{"name": string, "nex": string, "hasty": string, "better": "nex" | "hasty" | "same"}], "bottomLine": string, "risks": [{"title": string, "risk": string, "action": string, "consider": string}], "plan": [{"when": string, "goal": string, "tasks": [string]}], "assumptions": [string]}.',
  effort: "medium",
  schema: ReporterSchema,
};

export const reporterMessage = (project: string, steps: unknown[], totals: unknown, compliance: string[], answers: string[]) =>
  [
    tag("project", project),
    tag("steps", JSON.stringify(steps, null, 2)),
    tag("totals", JSON.stringify(totals)),
    tag("compliance", compliance.join("\n") || "None identified."),
    tag("answers", answers.join("\n") || "None given."),
  ].join("\n");
