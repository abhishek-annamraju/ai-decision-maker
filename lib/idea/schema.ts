import { z } from "zod";

/**
 * What Claude returns for a visitor's idea. Used as the structured-output schema (so the API enforces
 * the shape) and again on the server and client to validate. Numeric ranges and lengths are checked
 * after parsing in toMission, which clamps rather than rejects.
 */
const Level = z.enum(["none", "automation", "ml", "llm", "agent"]);

export const IdeaAnalysisSchema = z.object({
  offTopic: z
    .boolean()
    .describe("True if the text is not an idea for a business process, product feature or internal tool, or asks for something harmful."),
  title: z.string().describe("A short name for the idea, under 60 characters."),
  team: z.string().describe("The internal team that would own it, e.g. 'Finance operations'."),
  summary: z.string().describe("One plain sentence restating the idea."),
  today: z.array(z.string()).describe("2 to 3 short bullets on how the work is done today."),
  volume: z.object({
    amount: z.number().describe("Realistic monthly volume for a ~3,000-person software company."),
    unit: z.string().describe("Unit with period, e.g. 'invoices / month'."),
  }),
  budgetMonthly: z.number().describe("A sensible monthly running budget in USD."),
  dataSensitivity: z.enum(["public", "confidential", "personal", "regulated"]),
  subFeatures: z
    .array(
      z.object({
        name: z.string().describe("Short imperative name, e.g. 'Match invoice to purchase order'."),
        detail: z.string().describe("One line on what happens in this step today."),
        level: Level.describe("The LOWEST rung that does the job well."),
        acceptable: z.array(Level).describe("Other reasonable rungs; may be empty; never the chosen level."),
        deterministic: z.boolean().describe("True if results must be exactly repeatable (maths, money, compliance)."),
        humanGate: z.boolean().describe("True if a named person must own this decision; such steps use level 'none'."),
        callsPerTask: z.number().describe("How many times this step runs per unit of volume."),
        why: z.string().describe("One or two plain sentences on why that rung fits."),
      })
    )
    .describe("3 to 6 sub-features: the concrete steps the work goes through, in order."),
  recommendation: z.string().describe("2 to 3 plain sentences on what works best overall, including where NOT to use AI."),
  lesson: z.string().describe("One short sentence: the key takeaway."),
});

export type IdeaAnalysis = z.infer<typeof IdeaAnalysisSchema>;

/** Events the analyze route streams to the browser, one JSON object per line. */
export type AnalyzeEvent =
  | { type: "feature"; index: number; name: string }
  | { type: "done"; analysis: IdeaAnalysis; model: string }
  | { type: "error"; code: "invalid" | "off_topic" | "not_configured" | "rate_limited" | "refused" | "failed"; message: string };

export const IDEA_MIN = 12;
export const IDEA_MAX = 400;
