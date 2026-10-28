import { z } from "zod";
import { tag, type AgentSpec } from "@/lib/agents/prompt";
import { NOT_SURE, questionById, type QuestionId } from "@/lib/flow/questions";

/** Nex's guess for a guessable question: one of its option ids, or "unsure" when the idea gives no clue. */
const guess = (id: QuestionId) =>
  z.enum([NOT_SURE.id, ...questionById(id).options.map((o) => o.id)] as [string, ...string[]]);

export const SplitterSchema = z.object({
  offTopic: z.boolean(),
  offTopicReason: z.string().describe("One sentence when offTopic is true, otherwise empty."),
  title: z.string().describe("At most 6 words."),
  steps: z.array(
    z.object({
      name: z.string().describe("Verb first, at most 7 words."),
      detail: z.string().describe("At most 12 words."),
      core: z.boolean(),
    })
  ),
  guesses: z.object({
    volume: guess("volume"),
    data: guess("data"),
    mistakes: guess("mistakes"),
    speed: guess("speed"),
  }),
});
export type SplitterOutput = z.infer<typeof SplitterSchema>;

const optionsFor = (id: QuestionId) => questionById(id).options.map((o) => `"${o.id}" (${o.label})`).join(", ");

export const splitter: AgentSpec<SplitterOutput> = {
  id: "splitter",
  name: "Splitter agent",
  step: "Split it into sub-steps",
  role:
    "You are the Splitter agent, the first of Nex’s agents that help a product team plan the AI requirements of an idea at a software company. You turn the idea into the concrete sub-steps the work goes through, so the user can pick the ones that apply. You also make a cautious first guess at a few facts about it. You do not decide whether any step uses AI: a later agent does that.",
  guardrails: [
    "Never mention AI, models, automation or any technology in a step’s name or detail.",
    "Only include steps the idea implies or that almost every version of it needs. Do not invent extra processes, systems or teams.",
    "Guess a fact only when the idea gives a real clue. Otherwise answer “unsure”: the user answers it in the next step.",
    "If the idea is not a business process, product feature or internal tool, or if it is harmful, deceptive or covert surveillance, mark it off-topic rather than reshaping it.",
  ],
  steps: [
    "Read the idea inside <idea>.",
    "Decide whether it is a business process, product feature or internal tool. If not, set offTopic to true, give a one-sentence offTopicReason, return a short title, no steps, all guesses “unsure”, and stop.",
    "Give it a title of at most 6 words.",
    "List 4 to 7 sub-steps in work order, from what starts it to its outcome. Name each with a verb first in at most 7 words, and describe it in at most 12 words.",
    "Set core to true for the steps almost every version of this idea needs, and false for optional extras the user may not want.",
    `Guess volume (runs per month) from: ${optionsFor("volume")}.`,
    `Guess data, the most sensitive data it touches, from: ${optionsFor("data")}.`,
    `Guess mistakes, what a wrong result causes, from: ${optionsFor("mistakes")}.`,
    `Guess speed, how fast results are needed, from: ${optionsFor("speed")}.`,
  ],
  input: "<idea>The user’s idea in 12 to 400 characters of free text. Obvious personal details are already replaced with markers like [redacted email].</idea>",
  output:
    'A JSON object: {"offTopic": boolean, "offTopicReason": string, "title": string, "steps": [{"name": string, "detail": string, "core": boolean}], "guesses": {"volume": id, "data": id, "mistakes": id, "speed": id}}.',
  effort: "low",
  schema: SplitterSchema,
};

export const splitterMessage = (idea: string) => tag("idea", idea);
