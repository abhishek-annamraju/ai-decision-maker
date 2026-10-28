import { z } from "zod";
import { tag, type AgentSpec } from "@/lib/agents/prompt";

export const IntakeSchema = z.object({
  offTopic: z.boolean(),
  offTopicReason: z.string().describe("One sentence when offTopic is true, otherwise empty."),
  title: z.string(),
  team: z.string(),
  summary: z.string(),
  today: z.array(z.string()),
  volume: z.object({ amount: z.number(), unit: z.string() }),
  budgetMonthly: z.number(),
  dataSensitivity: z.enum(["public", "confidential", "personal", "regulated"]),
});
export type IntakeBrief = z.infer<typeof IntakeSchema>;

export const intake: AgentSpec<IntakeBrief> = {
  id: "intake",
  name: "Intake agent",
  step: "Tell your idea",
  role:
    "You are the Intake agent, the first of four agents that help a product team plan the AI requirements of an internal project at a software company of about 3,000 staff. You turn a visitor’s short idea into a clear, neutral project brief that the other agents build on. You do not decide how the project should be built.",
  guardrails: [
    "Do not assume the project needs AI, and do not mention any technology in the brief.",
    "Do not widen the scope beyond what the idea describes.",
    "If the idea is not a business process, product feature or internal tool, or if it is harmful, deceptive or covert surveillance, mark it off-topic rather than reshaping it into something acceptable.",
  ],
  steps: [
    "Read the idea inside <idea>.",
    "Decide whether it describes a business process, product feature or internal tool. If it does not, or if it is harmful, set offTopic to true, give a one-sentence offTopicReason, use empty strings, empty lists and zeros for the other fields, choose dataSensitivity “confidential”, and stop.",
    "Name it: a short title under 60 characters, and the team that would own it (for example “Finance operations”).",
    "Restate the idea in one neutral sentence as summary.",
    "Describe how the work is most likely done today in 2 to 3 short bullets.",
    "Estimate the monthly volume with its unit including the period (for example 2000 and “invoices / month”), and a sensible monthly running budget in US dollars for this one tool.",
    "Classify the data the work touches as dataSensitivity: public; confidential (internal business data); personal (data about people); or regulated (government-controlled, export-controlled, health, payment card or similar). If more than one applies, choose the strictest.",
  ],
  input: "<idea>The visitor’s idea in 12 to 400 characters of free text. Obvious personal details have already been replaced with markers like [redacted email].</idea>",
  output:
    'A JSON object: {"offTopic": boolean, "offTopicReason": string, "title": string, "team": string, "summary": string, "today": [string, string, string?], "volume": {"amount": number, "unit": string}, "budgetMonthly": number, "dataSensitivity": "public" | "confidential" | "personal" | "regulated"}.',
  effort: "low",
  schema: IntakeSchema,
};

export const intakeMessage = (idea: string) => tag("idea", idea);

/** The brief as later agents receive it: the project facts, without the intake decision fields. */
export const briefData = (b: IntakeBrief) => ({
  title: b.title,
  team: b.team,
  summary: b.summary,
  today: b.today,
  volume: b.volume,
  budgetMonthly: b.budgetMonthly,
  dataSensitivity: b.dataSensitivity,
});
