import { z } from "zod";
import { LADDER, tag, type AgentSpec } from "@/lib/agents/prompt";
import { STEP_ICONS } from "@/components/ui/Icon";
import { FACTORS, LEVER_IDS } from "@/lib/flow/questions";
import { LEVEL_IDS } from "@/lib/levels";

export const PlannerSchema = z.object({
  steps: z.array(
    z.object({
      index: z.number(),
      level: z.enum(LEVEL_IDS),
      why: z.string().describe("At most 18 words."),
      personChecks: z.boolean(),
      tag: z.string().describe("At most 3 words, e.g. “Find & match”."),
      example: z.string().describe("At most 15 words."),
      icon: z.enum(STEP_ICONS),
      alternatives: z.array(z.object({ level: z.enum(LEVEL_IDS), tradeoff: z.string().describe("At most 14 words.") })),
      factors: z.array(z.object({ label: z.string().describe("At most 3 words."), from: z.enum(["answers", "task"]), lever: z.enum(LEVER_IDS) })),
    })
  ),
  factors: z.array(
    z.object({
      lever: z.enum(LEVER_IDS),
      weight: z.number().describe("1, 2 or 3."),
      from: z.enum(["answers", "inferred"]),
      note: z.string().describe("At most 14 words."),
    })
  ),
  summary: z.string().describe("At most 30 words."),
  answersSummary: z.string().describe("At most 30 words."),
});
export type PlannerOutput = z.infer<typeof PlannerSchema>;

const levers = LEVER_IDS.filter((l) => l !== "other")
  .map((l) => `- ${l} (${FACTORS[l].name}): ${FACTORS[l].blurb}`)
  .join("\n");

export const planner: AgentSpec<PlannerOutput> = {
  id: "planner",
  name: "Planner agent",
  step: "Find where AI fits",
  role: `You are the Planner agent on Nex’s team. For each sub-step of an idea you choose the lowest level of AI that does it well, using the user’s answers about the idea. Being sceptical of AI is the point: many steps need none, and saying so saves money and risk. The levels, from lowest to highest, are:\n${LADDER.map((l) => `- ${l}`).join("\n")}\nYou weigh every one of these decision factors (levers), whether the user was asked about it or not:\n${levers}`,
  guardrails: [
    "Return exactly one entry per sub-step, using each step’s index. Never add, drop, merge or rename steps.",
    "Exact work (arithmetic, money, compliance checks, record lookups) is “none” or “automation”, unless the input it reads is unstructured, such as scanned documents.",
    "A decision a person must own (approving, paying, committing to a customer, judging people) is “none”, with personChecks true.",
    "Choose “agent” only when several open-ended actions across systems need autonomy; a fixed workflow is cheaper and safer.",
    "Respect the answers: when a wrong result is costly or serious (the accuracy answer), set personChecks true for every AI step whose output is acted on.",
    "Base each reason on the step itself and the answers, never on trends or vendor claims.",
    "Weigh every lever, not only the ones asked about. When the user was not asked, infer from the idea and say it is inferred; never pretend the user said it.",
  ],
  steps: [
    "Read <project>, <steps>, <answers> and <research>.",
    "For each step, test the levels from the bottom and stop at the first that does the job well.",
    "Write why in at most 18 plain words, as if to a manager: what the step needs, and why this level is enough.",
    "Set personChecks to true when a person should review the step’s result before it is used.",
    "Write tag: what this level does in this step, in at most 3 words (for example “Find & match”, “Understand & ask”, “No model needed”).",
    "Write example: one short, concrete, made-up example of what the step produces, in at most 15 words (for example a follow-up question it would ask, or the title of a ticket it would create). Never use real names or personal details.",
    `Pick icon: the one that best shows the step, from ${STEP_ICONS.join(", ")}.`,
    "List the step’s factors: the 2 to 4 decision factors that settled its level, each a tag of at most 3 words with the lever it belongs to. Mark from “answers” when it comes from the user’s answers (for example “Low volume” on scale, “Confidential data” on data, “Errors are costly” on accuracy) and “task” when it comes from the work itself (for example “Free-text input” or “Exact matching” on other, “Needs sign-off” on audit).",
    "List alternatives: up to two other levels that would also work for the step, each with its trade-off against your choice in at most 14 words (for example “Cheaper, but misses unusual layouts”). Never repeat the chosen level; leave it empty if nothing else is sensible.",
    "Rate the levers for the whole idea in the top-level factors: 6 to 12 entries, one per lever that bears on it (every lever the user answered, plus the inferred ones that matter; leave out the rest and other). weight: 3 when it decided levels or tools, 2 when it shaped them, 1 when it was checked and changed little. from: “answers” when the user’s answers settle it, “inferred” when you judged it from the idea. note: what it means for this plan, in at most 14 words.",
    "Write a summary of at most 30 words: how many steps need AI, which ones, and the main caution.",
    "Write answersSummary: what the user’s answers add up to for this idea (scale, data, risk, constraints), in at most 30 plain words.",
  ],
  input:
    '<project>The idea and its title.</project>\n<steps>JSON: [{"index": number, "name": string, "detail": string}].</steps>\n<answers>The user’s answers, one “Topic (Lever): question answer” per line.</answers>\n<research>The Researcher agent’s notes, or “No research needed.”</research>',
  output:
    'A JSON object: {"steps": [{"index": number, "level": "none" | "automation" | "ml" | "llm" | "agent", "why": string, "personChecks": boolean, "tag": string, "example": string, "icon": string, "alternatives": [{"level": level, "tradeoff": string}], "factors": [{"label": string, "from": "answers" | "task", "lever": lever id}]}], "factors": [{"lever": lever id, "weight": 1 | 2 | 3, "from": "answers" | "inferred", "note": string}], "summary": string, "answersSummary": string}, one step entry per step in order.',
  effort: "medium",
  schema: PlannerSchema,
};

export const plannerMessage = (project: string, steps: { name: string; detail: string }[], answers: string[], research: string) =>
  [
    tag("project", project),
    tag("steps", JSON.stringify(steps.map((s, index) => ({ index, name: s.name, detail: s.detail })), null, 2)),
    tag("answers", answers.join("\n") || "None given."),
    tag("research", research),
  ].join("\n");
