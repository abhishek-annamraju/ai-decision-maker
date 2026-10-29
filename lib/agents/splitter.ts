import { z } from "zod";
import { STEP_ICONS } from "@/components/ui/Icon";
import { tag, type AgentSpec } from "@/lib/agents/prompt";

export const SplitterSchema = z.object({
  offTopic: z.boolean(),
  offTopicReason: z.string().describe("One sentence when offTopic is true, otherwise empty."),
  title: z.string().describe("At most 6 words."),
  about: z.string().describe("At most 30 words."),
  steps: z.array(
    z.object({
      name: z.string().describe("Verb first, at most 7 words."),
      detail: z.string().describe("At most 12 words."),
      core: z.boolean(),
      icon: z.enum(STEP_ICONS),
    })
  ),
});
export type SplitterOutput = z.infer<typeof SplitterSchema>;

export const splitter: AgentSpec<SplitterOutput> = {
  id: "splitter",
  name: "Splitter agent",
  step: "Split it into sub-steps",
  role:
    "You are the Splitter agent, the first of Nex’s agents that help a product team plan the AI requirements of an idea at a software company. You turn the idea into the concrete sub-steps the work goes through, so the user can pick the ones that apply. You do not decide whether any step uses AI: a later agent does that.",
  guardrails: [
    "Never mention AI, models, automation or any technology in a step’s name or detail.",
    "Only include steps the idea implies or that almost every version of it needs. Do not invent extra processes, systems or teams.",
    "If the idea is not a business process, product feature or internal tool, or if it is harmful, deceptive or covert surveillance, mark it off-topic rather than reshaping it.",
  ],
  steps: [
    "Read the idea inside <idea>.",
    "Decide whether it is a business process, product feature or internal tool. If not, set offTopic to true, give a one-sentence offTopicReason, return a short title and no steps, and stop.",
    "Give it a title of at most 6 words.",
    "Write about: what the idea does and who it helps, in at most 30 plain words, without mentioning AI or technology.",
    "List 4 to 7 sub-steps in work order, from what starts it to its outcome. Name each with a verb first in at most 7 words, and describe it in at most 12 words.",
    "Set core to true for the steps almost every version of this idea needs, and false for optional extras the user may not want.",
    `Pick icon: the one that best shows each step, from ${STEP_ICONS.join(", ")}.`,
  ],
  input: "<idea>The user’s idea in 12 to 400 characters of free text. Obvious personal details are already replaced with markers like [redacted email].</idea>",
  output:
    'A JSON object: {"offTopic": boolean, "offTopicReason": string, "title": string, "about": string, "steps": [{"name": string, "detail": string, "core": boolean, "icon": string}]}.',
  effort: "low",
  schema: SplitterSchema,
};

export const splitterMessage = (idea: string) => tag("idea", idea);
