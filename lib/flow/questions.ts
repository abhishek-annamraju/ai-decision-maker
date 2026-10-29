import type { IconName, StepIcon } from "@/components/ui/Icon";

/**
 * Step 3: the guided questions. The Questioner agent writes them for each idea, in the idea's own terms,
 * choosing which decision factors are worth asking about; every question sets one factor, so later agents
 * and the cost maths know what each answer means. Multiple choice only; the app adds "Not sure".
 */

/**
 * The decision factors Nex weighs for every idea: the 15 from the original mission game, plus budget,
 * speed and model choice. Only scale and budget are always asked (the cost maths needs them); the
 * Questioner asks about the others only when they would change the plan for this idea, and the Planner
 * infers the rest and rates how much each one shaped the plan.
 */
export const LEVER_IDS = [
  "scale",
  "budget",
  "modelcost",
  "hype",
  "data",
  "residency",
  "sovereignty",
  "consent",
  "accuracy",
  "audit",
  "fairness",
  "hosting",
  "providers",
  "speed",
  "churn",
  "team",
  "maintenance",
  "adoption",
  "other",
] as const;
export type LeverId = (typeof LEVER_IDS)[number];

/** Families of factors, for grouping (the report's treemap). */
export const FACTOR_GROUPS = ["cost", "data", "risk", "tech", "people", "work"] as const;
export type FactorGroup = (typeof FACTOR_GROUPS)[number];
export const GROUP_NAMES: Record<FactorGroup, string> = {
  cost: "Cost",
  data: "Data & law",
  risk: "Quality & risk",
  tech: "Tech & vendors",
  people: "People",
  work: "The work itself",
};

export interface FactorInfo {
  name: string;
  group: FactorGroup;
  icon: IconName;
  /** What the factor asks, in a few plain words. */
  blurb: string;
}

export const FACTORS: Record<LeverId, FactorInfo> = {
  scale: { name: "Volume & cost at scale", group: "cost", icon: "chart", blurb: "How much work arrives, and what happens at 3× that." },
  budget: { name: "Budget", group: "cost", icon: "budget", blurb: "What it may cost to run each month." },
  modelcost: { name: "Model size & cost", group: "cost", icon: "coins", blurb: "The smallest model that does the job." },
  hype: { name: "Vendor hype", group: "cost", icon: "value", blurb: "An “AI add-on” against what is actually needed." },
  data: { name: "Data sensitivity", group: "data", icon: "lock", blurb: "Public, internal, personal or regulated data." },
  residency: { name: "Data residency", group: "data", icon: "globe", blurb: "Which country or region the data may be processed in." },
  sovereignty: { name: "Model origin", group: "data", icon: "globe", blurb: "Whose models customers or law allow." },
  consent: { name: "Privacy & consent law", group: "data", icon: "document", blurb: "Recording people or using data about them." },
  accuracy: { name: "Quality & evaluation", group: "risk", icon: "quality", blurb: "What a wrong result costs, and how quality is checked." },
  audit: { name: "Compliance & audit", group: "risk", icon: "clipboard", blurb: "Audit trails and exact, repeatable results." },
  fairness: { name: "Fairness", group: "risk", icon: "scale", blurb: "Scoring or judging people." },
  hosting: { name: "Hosting", group: "tech", icon: "cloud", blurb: "Public API, your cloud, a private network or your own servers." },
  providers: { name: "Model choice", group: "tech", icon: "chip", blurb: "Which providers contracts or policy allow." },
  speed: { name: "Speed", group: "tech", icon: "speed", blurb: "Seconds, minutes or overnight." },
  churn: { name: "Vendor & model churn", group: "tech", icon: "churn", blurb: "Models retired or changed under you." },
  team: { name: "Build vs buy", group: "people", icon: "box", blurb: "Build it, buy it, or pilot first." },
  maintenance: { name: "Change & maintenance", group: "people", icon: "wrench", blurb: "Who keeps it running and up to date." },
  adoption: { name: "Adoption & trust", group: "people", icon: "trust", blurb: "Whether the people who use it will trust it." },
  other: { name: "The work itself", group: "work", icon: "help", blurb: "Something specific to this idea." },
};

export const LEVER_NAMES = Object.fromEntries(LEVER_IDS.map((id) => [id, FACTORS[id].name])) as Record<LeverId, string>;

/** Factors every question set covers: the cost maths needs a volume and a budget. */
export const REQUIRED_LEVERS: LeverId[] = ["scale", "budget"];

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
