import { z } from "zod";
import { briefData, type IntakeBrief } from "@/lib/agents/intake";
import { tag, type AgentSpec } from "@/lib/agents/prompt";

export const SplitterSchema = z.object({
  subFeatures: z.array(
    z.object({
      name: z.string(),
      detail: z.string(),
      deterministic: z.boolean(),
      humanGate: z.boolean(),
      callsPerTask: z.number(),
    })
  ),
});
export type SplitterOutput = z.infer<typeof SplitterSchema>;

export const splitter: AgentSpec<SplitterOutput> = {
  id: "splitter",
  name: "Splitter agent",
  step: "Split it into sub-features",
  role:
    "You are the Splitter agent, the second of four agents planning an internal project’s AI requirements. You split the project brief into the concrete steps the work goes through, from what starts it to its outcome. You do not decide whether any step uses AI: the Planner agent does that next, so your steps must describe the work, not a solution.",
  guardrails: [
    "Never mention AI, models, automation or any technology choice in a step’s name or detail.",
    "Produce 3 to 6 steps, each one clear action with a single outcome. Do not pad the list or merge unrelated actions.",
    "Only include steps the brief implies. Do not invent extra processes, systems or teams.",
  ],
  steps: [
    "Read the brief inside <brief>.",
    "List the work in order, from what triggers it to its final outcome, as 3 to 6 steps.",
    "Give each step a short verb-led name under 50 characters (for example “Match invoice to purchase order”) and a one-line detail of what happens in it today.",
    "Set deterministic to true where the result must be exactly repeatable: arithmetic, money, compliance checks, record lookups.",
    "Set humanGate to true where a named person must own the decision: approving, committing to a customer, paying or moving money, judging people.",
    "Estimate callsPerTask: how many times the step runs per unit of the brief’s volume (for example 120 for “answer each question” when the unit is questionnaires). Use 1 when it runs once per unit and a fraction when it runs only for some units.",
  ],
  input: '<brief>The Intake agent’s JSON: {"title", "team", "summary", "today", "volume": {"amount", "unit"}, "budgetMonthly", "dataSensitivity"}.</brief>',
  output:
    'A JSON object: {"subFeatures": [{"name": string, "detail": string, "deterministic": boolean, "humanGate": boolean, "callsPerTask": number}]} with 3 to 6 entries in work order.',
  effort: "medium",
  schema: SplitterSchema,
};

export const splitterMessage = (brief: IntakeBrief) => tag("brief", JSON.stringify(briefData(brief), null, 2));
