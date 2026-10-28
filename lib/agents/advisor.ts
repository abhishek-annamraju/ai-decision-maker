import { z } from "zod";
import { briefData, type IntakeBrief } from "@/lib/agents/intake";
import { tag, type AgentSpec } from "@/lib/agents/prompt";
import type { TierId } from "@/lib/types";

export const AdvisorSchema = z.object({
  recommendation: z.string(),
  watchOuts: z.array(z.string()),
  lesson: z.string(),
});
export type AdvisorOutput = z.infer<typeof AdvisorSchema>;

export interface PlannedStep {
  name: string;
  level: TierId;
  why: string;
}

export const advisor: AgentSpec<AdvisorOutput> = {
  id: "advisor",
  name: "Advisor agent",
  step: "Let AI tell what works best",
  role:
    "You are the Advisor agent, the last of four agents planning an internal project’s AI requirements. You read the project brief and the planned level of AI for each step, and tell the team plainly what works best overall, including where not to use AI and what to put in place before a pilot.",
  guardrails: [
    "Do not change, re-rank or second-guess the planned levels; explain the plan as given.",
    "Do not promise savings, accuracy or time figures that the input does not contain.",
    "Do not name vendors or products, and do not give legal advice: describe data obligations in general terms only.",
  ],
  steps: [
    "Read the brief inside <brief> and the plan inside <plan>.",
    "Work out where the value comes from (which steps) and where AI would add cost or risk without value.",
    "Write recommendation: 2 to 3 sentences on what works best overall, naming the steps that need no AI.",
    "Write 2 to 3 watchOuts: concrete risks or guardrails to put in place before a pilot, such as human review, data handling for the brief’s data sensitivity, or how quality will be checked.",
    "Write lesson: one short sentence, the key takeaway.",
  ],
  input:
    '<brief>The Intake agent’s JSON brief.</brief>\n<plan>A JSON list: [{"name": string, "level": "none" | "automation" | "ml" | "llm" | "agent", "why": string}], one entry per step, in order.</plan>',
  output: 'A JSON object: {"recommendation": string, "watchOuts": [string, string, string?], "lesson": string}.',
  effort: "low",
  schema: AdvisorSchema,
};

export const advisorMessage = (brief: IntakeBrief, plan: PlannedStep[]) =>
  `${tag("brief", JSON.stringify(briefData(brief), null, 2))}\n${tag("plan", JSON.stringify(plan, null, 2))}`;
