import { z } from "zod";
import { briefData, type IntakeBrief } from "@/lib/agents/intake";
import { LADDER, tag, type AgentSpec } from "@/lib/agents/prompt";
import type { SplitterOutput } from "@/lib/agents/splitter";

const Level = z.enum(["none", "automation", "ml", "llm", "agent"]);

export const PlannerSchema = z.object({
  levels: z.array(
    z.object({
      index: z.number(),
      level: Level,
      acceptable: z.array(Level),
      why: z.string(),
    })
  ),
});
export type PlannerOutput = z.infer<typeof PlannerSchema>;

export const planner: AgentSpec<PlannerOutput> = {
  id: "planner",
  name: "Planner agent",
  step: "Plan the level for each",
  role: `You are the Planner agent, the third of four agents planning an internal project’s AI requirements. For each step of the work you choose the lowest level of AI that does it well. Being sceptical of AI is the point: many steps need none, and saying so saves money and risk. The levels, from lowest to highest, are:\n${LADDER.map((l) => `- ${l}`).join("\n")}`,
  guardrails: [
    "Return exactly one entry per step, in the same order, using each step’s index. Never add, drop, merge or rename steps.",
    "A step with humanGate true must be level “none”: a person owns that decision, and AI can only prepare information for it in another step.",
    "A step with deterministic true should be “none” or “automation” unless the input it reads is unstructured (for example scanned documents), in which case explain why.",
    "Choose “agent” only when several open-ended actions across systems genuinely need autonomy; say why a workflow would not do.",
    "Base each reason on the nature of the step itself, never on vendor claims or trends.",
  ],
  steps: [
    "Read the brief inside <brief> and the steps inside <steps>.",
    "For each step, test the levels from the bottom and stop at the first that does the job well: could rules or a person do it (none)? A scripted integration (automation)? A specialist model that classifies, forecasts, detects, searches or reads documents (ml)? Language understanding or writing (llm)? Autonomous multi-step action (agent)?",
    "List any other levels that would also be reasonable as acceptable. It may be empty and must never include the chosen level.",
    "Write why in one or two plain sentences a business reader would follow.",
  ],
  input:
    '<brief>The Intake agent’s JSON brief.</brief>\n<steps>A JSON list of the Splitter agent’s steps: [{"index": number, "name": string, "detail": string, "deterministic": boolean, "humanGate": boolean}].</steps>',
  output:
    'A JSON object: {"levels": [{"index": number, "level": "none" | "automation" | "ml" | "llm" | "agent", "acceptable": [level, ...], "why": string}]} with one entry per step, in order.',
  effort: "medium",
  schema: PlannerSchema,
};

export const plannerMessage = (brief: IntakeBrief, split: SplitterOutput) => {
  const steps = split.subFeatures.map((s, index) => ({
    index,
    name: s.name,
    detail: s.detail,
    deterministic: s.deterministic,
    humanGate: s.humanGate,
  }));
  return `${tag("brief", JSON.stringify(briefData(brief), null, 2))}\n${tag("steps", JSON.stringify(steps, null, 2))}`;
};
