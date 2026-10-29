import { z } from "zod";
import { STEP_ICONS } from "@/components/ui/Icon";
import { tag, type AgentSpec } from "@/lib/agents/prompt";
import { FACTORS, LEVER_IDS, REQUIRED_LEVERS, SINGLE_CHOICE_LEVERS } from "@/lib/flow/questions";

export const QuestionerSchema = z.object({
  questions: z.array(
    z.object({
      lever: z.enum(LEVER_IDS),
      topic: z.string().describe("At most 3 words."),
      icon: z.enum(STEP_ICONS),
      ask: z.string().describe("At most 14 words."),
      why: z.string().describe("At most 12 words."),
      unit: z.string().describe("For scale only, e.g. “questionnaires”. Otherwise empty."),
      options: z.array(
        z.object({
          label: z.string().describe("At most 8 words."),
          amount: z.number().nullable(),
        })
      ),
      multi: z.boolean(),
      suggested: z.array(z.number()),
    })
  ),
});
export type QuestionerOutput = z.infer<typeof QuestionerSchema>;

const levers = LEVER_IDS.filter((l) => l !== "other")
  .map((l) => `- ${l} (${FACTORS[l].name}): ${FACTORS[l].blurb}`)
  .join("\n");

export const questioner: AgentSpec<QuestionerOutput> = {
  id: "questioner",
  name: "Questioner agent",
  step: "Answer a few questions",
  role:
    `You are the Questioner agent on Nex’s team. Before Nex decides where AI fits in an idea and what it would cost, the user answers a few multiple-choice questions. Nex weighs these decision factors (levers) for every idea:\n${levers}\nNex infers most of them from the idea itself. You choose the few that only the user can settle and that would change the plan for this specific idea, and write a question for each in the idea’s own words and units. You also pick the answer most likely to be true, so the user only has to change what is different for them.`,
  guardrails: [
    `Ask 5 to 8 questions, each about the idea as a whole and each setting one lever from the list in Role, or other for one idea-specific question that would change the plan (for example “How many questions does a typical RFP have?”).`,
    `Always ask ${REQUIRED_LEVERS.join(" and ")}: the cost maths needs them. Choose the rest for this idea, never a fixed set: a sales-call tool may need consent and residency; a pay calculation, audit; a hiring screen, fairness; an internal helpdesk, adoption. Skip a lever when the idea already makes the answer obvious. Never ask the same lever twice, except other.`,
    "Multiple choice only: 2 to 4 options per question, covering the realistic range for this idea. Never ask for free text. Do not add a “Not sure” option: the app adds it.",
    `Set multi to true when several options can honestly apply at once (for example the kinds of data involved, or the clouds a company uses), and make those options independent. Otherwise keep options mutually exclusive and multi false. ${SINGLE_CHOICE_LEVERS.join(", ")} are always single choice.`,
    "Use the idea’s own terms and units, for example “How many questionnaires do you answer a month?”, never “How many times will this run?”.",
    "Do not ask which AI, model or technology to use: later agents decide that from the answers.",
    "Ask neutrally. Do not lead the user toward any answer.",
    "Set amount exactly as Output format says. Do not put numbers in amount for other levers.",
    "For suggested, use domain knowledge of how this kind of work is usually done at a mid-sized company (for example, bids for government contracts often include controlled information). Choose the most typical option, never the most dramatic: exactly one index when multi is false; one or more when multi is true.",
  ],
  steps: [
    "Read the idea and its sub-steps inside <project> and <steps>.",
    "Decide which levers need asking for this idea: the required ones, plus the 3 to 6 whose answer the user knows better than Nex and that would change the plan.",
    "Write each question in at most 14 words, its why (what the answer changes) in at most 12 words, and a topic of at most 3 words for the answer card.",
    `Pick icon for each question, from ${STEP_ICONS.join(", ")}.`,
    "Write 2 to 4 options in at most 8 words each, from smallest to largest where they are ordered.",
    "Decide multi, then fill amount and unit.",
    "Pick suggested: the index (or, for multi, indexes) of the most likely option(s).",
  ],
  input:
    '<project>The idea and its title.</project>\n<steps>JSON: [{"name": string, "detail": string}], the sub-steps the user kept.</steps>',
  output:
    'A JSON object: {"questions": [{"lever": one of the lever ids, "topic": string, "icon": string, "ask": string, "why": string, "unit": string, "options": [{"label": string, "amount": number | null}], "multi": boolean, "suggested": [number, ...]}]}, in the order they should be asked. amount: for scale, a typical monthly count within that option’s range in the unit given by unit (for example 30 for “10 to 50 questionnaires a month”); for budget, the top of the option’s monthly range in US dollars, or null for an open-ended top option; for accuracy, the severity of a wrong result: 1 minor, 2 costly, 3 serious (legal, financial or safety harm); null for every other lever. unit: what scale counts; empty for every other lever.',
  effort: "low",
  schema: QuestionerSchema,
};

export const questionerMessage = (project: string, steps: { name: string; detail: string }[]) =>
  [tag("project", project), tag("steps", JSON.stringify(steps, null, 2))].join("\n");
