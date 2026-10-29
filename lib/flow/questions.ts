import type { StepIcon } from "@/components/ui/Icon";

/**
 * Step 3: the guided questions. The Questioner agent writes them for each idea, in the idea's own terms,
 * but every question sets one of a fixed set of decision levers, so later agents and the cost maths know
 * what each answer means. Multiple choice only; the app adds "Not sure" to every question.
 */

export const LEVER_IDS = ["scale", "budget", "data", "residency", "accuracy", "speed", "hosting", "providers", "team", "other"] as const;
export type LeverId = (typeof LEVER_IDS)[number];

export const LEVER_NAMES: Record<LeverId, string> = {
  scale: "Scale",
  budget: "Budget",
  data: "Data sensitivity",
  residency: "Data location",
  accuracy: "Accuracy",
  speed: "Speed",
  hosting: "Hosting",
  providers: "Model choice",
  team: "Build or buy",
  other: "Other",
};

/** Levers every question set covers; the rest are asked only when they would change the plan. */
export const REQUIRED_LEVERS: LeverId[] = ["scale", "budget", "data", "accuracy", "speed", "hosting"];

export interface Question {
  lever: LeverId;
  /** A short label for the answer card, e.g. "Questions per RFP". */
  topic: string;
  icon: StepIcon;
  ask: string;
  why: string;
  /** What scale counts, e.g. "questionnaires". Empty for other levers. */
  unit: string;
  /**
   * `amount` carries the number behind an option where the app needs one: a typical monthly count for
   * scale, the top of the monthly US dollar range for budget (null when open-ended), and severity 1 to 3
   * for accuracy. Null otherwise.
   */
  options: { label: string; amount: number | null }[];
  /** True when more than one option can apply (for example several kinds of data). */
  multi: boolean;
  /** The option(s) Nex would pick for a typical company, from domain knowledge. One unless multi. */
  suggested: number[];
}

/** The answer index meaning "Not sure". It is always the only choice when picked. */
export const NOT_SURE = -1;
export const NOT_SURE_LABEL = "Not sure";

/** Levers whose options run from least to most, so the page can draw them as growing amounts. */
export const ORDERED_LEVERS: LeverId[] = ["scale", "budget", "accuracy"];

/** Levers that need one number from one answer, so they are always single choice. */
export const SINGLE_CHOICE_LEVERS: LeverId[] = ["scale", "budget", "accuracy"];

/** One entry per question: the chosen option indexes ([NOT_SURE] for "Not sure"), or null while unanswered. */
export type Answer = number[];
export type Answers = (Answer | null)[];

/** A settled answer, as the planner and architect receive it. */
export interface Fact {
  lever: LeverId;
  topic: string;
  question: string;
  answer: string;
  amount: number | null;
  unit: string;
}

export function answerText(q: Question, a: Answer | null | undefined): string {
  if (!a?.length) return "";
  if (a.includes(NOT_SURE)) return NOT_SURE_LABEL;
  return a
    .map((i) => q.options[i]?.label)
    .filter(Boolean)
    .join(", ");
}

export const isAnswered = (a: Answer | null | undefined) => !!a && a.length > 0;

export const allAnswered = (questions: Question[], answers: Answers) => questions.every((_, i) => isAnswered(answers[i]));

export const firstUnanswered = (questions: Question[], answers: Answers) => questions.findIndex((_, i) => !isAnswered(answers[i]));

export function factsFrom(questions: Question[], answers: Answers): Fact[] {
  return questions.flatMap((q, i) => {
    const a = answers[i];
    if (!isAnswered(a)) return [];
    // A number only means something for a single choice.
    const amount = a!.length === 1 && a![0] !== NOT_SURE ? (q.options[a![0]]?.amount ?? null) : null;
    return [{ lever: q.lever, topic: q.topic, question: q.ask, answer: answerText(q, a), amount, unit: q.unit }];
  });
}

/** The facts as plain lines for an agent or the copied plan. */
export const factLines = (facts: Fact[]) => facts.map((f) => `${f.topic} (${LEVER_NAMES[f.lever]}): ${f.question} ${f.answer}`);

/** The idea's monthly volume, if the user gave one. */
export function volumeOf(facts: Fact[]): { amount: number; unit: string } | null {
  const f = facts.find((x) => x.lever === "scale" && x.amount !== null && x.amount > 0);
  return f ? { amount: f.amount!, unit: f.unit || "runs" } : null;
}

/** The top of the budget range in US dollars a month, or null when there is no ceiling to compare against. */
export function budgetCapOf(facts: Fact[]): number | null {
  const f = facts.find((x) => x.lever === "budget");
  return f?.amount && f.amount > 0 ? f.amount : null;
}

export const budgetTextOf = (facts: Fact[]) => facts.find((x) => x.lever === "budget")?.answer ?? "";

/** True when the user said a wrong result has serious consequences (severity 3). */
export const mistakesAreSerious = (facts: Fact[]) => facts.some((f) => f.lever === "accuracy" && (f.amount ?? 0) >= 3);
