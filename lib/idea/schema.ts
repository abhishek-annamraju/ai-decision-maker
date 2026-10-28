import { z } from "zod";

/**
 * The full analysis of a visitor's idea, assembled from the four agents' outputs (see lib/agents).
 * Validated again in the browser before use; numbers and lengths are clamped in toMission.
 */
const Level = z.enum(["none", "automation", "ml", "llm", "agent"]);

export const IdeaAnalysisSchema = z.object({
  offTopic: z.boolean(),
  title: z.string(),
  team: z.string(),
  summary: z.string(),
  today: z.array(z.string()),
  volume: z.object({ amount: z.number(), unit: z.string() }),
  budgetMonthly: z.number(),
  dataSensitivity: z.enum(["public", "confidential", "personal", "regulated"]),
  subFeatures: z.array(
    z.object({
      name: z.string(),
      detail: z.string(),
      level: Level,
      acceptable: z.array(Level),
      deterministic: z.boolean(),
      humanGate: z.boolean(),
      callsPerTask: z.number(),
      why: z.string(),
    })
  ),
  recommendation: z.string(),
  watchOuts: z.array(z.string()).default([]),
  lesson: z.string(),
});

export type IdeaAnalysis = z.infer<typeof IdeaAnalysisSchema>;

/** Events the analyze route streams to the browser, one JSON object per line. */
export type AgentId = "intake" | "splitter" | "planner" | "advisor";

export type AnalyzeEvent =
  | { type: "stage"; agent: AgentId; status: "start" | "done" }
  | { type: "feature"; index: number; name: string }
  | { type: "level"; index: number; level: z.infer<typeof Level> }
  | { type: "done"; analysis: IdeaAnalysis; model: string }
  | { type: "error"; code: "invalid" | "off_topic" | "not_configured" | "rate_limited" | "refused" | "failed"; message: string };

export const IDEA_MIN = 12;
export const IDEA_MAX = 400;
