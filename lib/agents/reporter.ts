import { z } from "zod";
import { tag, type AgentSpec } from "@/lib/agents/prompt";

export const ReporterSchema = z.object({
  headline: z.string().describe("At most 14 words."),
  summary: z.string().describe("At most 60 words."),
  dimensions: z.array(
    z.object({
      name: z.string().describe("At most 3 words."),
      nex: z.string().describe("At most 16 words."),
      hasty: z.string().describe("At most 16 words."),
      better: z.enum(["nex", "hasty", "same"]),
    })
  ),
  hastyRisks: z.array(z.string().describe("At most 18 words.")),
  nextSteps: z.array(z.string().describe("At most 16 words.")),
});
export type ReporterOutput = z.infer<typeof ReporterSchema>;

/** The dimensions every report compares, in this order. */
export const REPORT_DIMENSIONS = ["Running cost", "Build effort", "Maintenance", "Risk & errors", "Data & compliance", "People & oversight", "Vendor lock-in"];

/**
 * The Reporter agent writes the closing report: Nex's plan against the hasty "AI everywhere" approach,
 * for a manager. The money is computed by the app and handed over as data; the agent explains it.
 */
export const reporter: AgentSpec<ReporterOutput> = {
  id: "reporter",
  name: "Reporter agent",
  step: "Generate the report",
  role:
    "You are the Reporter agent on Nex’s team. You write a short decision report for a manager that compares two ways to build the same idea: Nex’s plan (each step at the lowest level of AI that works, with chosen tools) and the hasty approach of putting AI everywhere. You make the trade-offs clear enough to decide on.",
  guardrails: [
    "Use the costs exactly as given in <steps> and <totals>. Never compute, round differently or invent figures; refer to them in words (for example “about a tenth of the cost”).",
    "Be fair. Where AI everywhere is genuinely better (for example faster to demo, or one vendor to manage), say so and mark it better.",
    "Write for a non-technical manager: plain words, no jargon, no hype.",
    `Compare exactly these dimensions, in this order: ${REPORT_DIMENSIONS.join(", ")}.`,
  ],
  steps: [
    "Read <project>, <steps>, <totals> and <answers>.",
    "Write a headline of at most 14 words with the main finding.",
    "Write a summary of at most 60 words: what Nex recommends, what it saves, and the main caution.",
    "For each dimension, say in at most 16 words how Nex’s plan and AI everywhere compare, and which is better (or the same).",
    "List 2 to 3 risks of AI everywhere for this idea, and 3 next steps to start Nex’s plan (for example a pilot with a measure of success).",
  ],
  input:
    "<project>The idea and its title.</project>\n<steps>JSON: each step’s level and tool in Nex’s plan with its monthly cost, and the AI-everywhere tool with its monthly cost.</steps>\n<totals>Monthly totals for both approaches and the budget.</totals>\n<answers>The user’s answers, one per line.</answers>",
  output:
    'A JSON object: {"headline": string, "summary": string, "dimensions": [{"name": string, "nex": string, "hasty": string, "better": "nex" | "hasty" | "same"}], "hastyRisks": [string], "nextSteps": [string]}.',
  effort: "medium",
  schema: ReporterSchema,
};

export const reporterMessage = (project: string, steps: unknown[], totals: unknown, answers: string[]) =>
  [
    tag("project", project),
    tag("steps", JSON.stringify(steps, null, 2)),
    tag("totals", JSON.stringify(totals)),
    tag("answers", answers.join("\n") || "None given."),
  ].join("\n");
