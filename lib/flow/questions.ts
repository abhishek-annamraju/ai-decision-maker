/**
 * Step 3: the guided questions. One per decision lever, multiple choice only, asked about the idea as a
 * whole. Nex pre-selects its guess where the idea itself gives a clue; company facts (budget, cloud,
 * team, providers) are always the user's to answer. Every question has a "Not sure" way out.
 */

export const QUESTION_IDS = ["volume", "budget", "data", "residency", "mistakes", "speed", "cloud", "providers", "team"] as const;
export type QuestionId = (typeof QUESTION_IDS)[number];

export interface Option {
  id: string;
  label: string;
}

export interface Question {
  id: QuestionId;
  /** The decision lever this question sets. */
  lever: string;
  ask: string;
  /** Why it matters, in one short line. */
  why: string;
  options: Option[];
  /** Asked only when this returns true (for example residency only for personal or regulated data). */
  when?: (answers: Answers) => boolean;
}

export type Answers = Partial<Record<QuestionId, string>>;

export const NOT_SURE: Option = { id: "unsure", label: "Not sure" };

export const QUESTIONS: Question[] = [
  {
    id: "volume",
    lever: "Scale",
    ask: "How many times a month will this run?",
    why: "More runs means every cent per run matters.",
    options: [
      { id: "lt1k", label: "Under 1,000" },
      { id: "1k-10k", label: "1,000 to 10,000" },
      { id: "10k-100k", label: "10,000 to 100,000" },
      { id: "gt100k", label: "Over 100,000" },
    ],
  },
  {
    id: "budget",
    lever: "Budget",
    ask: "What can you spend each month to run it?",
    why: "It rules some models and hosting in or out.",
    options: [
      { id: "lt500", label: "Under $500" },
      { id: "500-2k", label: "$500 to $2,000" },
      { id: "2k-10k", label: "$2,000 to $10,000" },
      { id: "gt10k", label: "Over $10,000" },
    ],
  },
  {
    id: "data",
    lever: "Data sensitivity",
    ask: "What is the most sensitive data it touches?",
    why: "Sensitive data limits where AI can run.",
    options: [
      { id: "public", label: "Public information" },
      { id: "internal", label: "Internal business data" },
      { id: "personal", label: "Personal data about customers or staff" },
      { id: "regulated", label: "Regulated data (government, health, finance)" },
    ],
  },
  {
    id: "residency",
    lever: "Data location",
    ask: "Where must that data stay?",
    why: "Laws and contracts can decide where data is processed.",
    options: [
      { id: "anywhere", label: "Anywhere" },
      { id: "region", label: "In our country or region" },
      { id: "govcloud", label: "Government cloud only" },
    ],
    when: (a) => a.data === "personal" || a.data === "regulated",
  },
  {
    id: "mistakes",
    lever: "Accuracy",
    ask: "If a result is wrong, what happens?",
    why: "Decides how much a person stays in the loop.",
    options: [
      { id: "minor", label: "A small hassle, easy to fix" },
      { id: "costly", label: "It costs money, so a person should check" },
      { id: "serious", label: "Serious: legal, financial or safety harm" },
    ],
  },
  {
    id: "speed",
    lever: "Speed",
    ask: "How fast must a result come back?",
    why: "Work that can wait can be batched for much less.",
    options: [
      { id: "seconds", label: "In seconds, while someone waits" },
      { id: "minutes", label: "Within a few minutes" },
      { id: "overnight", label: "Overnight is fine" },
    ],
  },
  {
    id: "cloud",
    lever: "Hosting",
    ask: "Where does your company run software today?",
    why: "Using what you already have is faster to approve.",
    options: [
      { id: "aws", label: "AWS" },
      { id: "azure", label: "Microsoft Azure" },
      { id: "gcp", label: "Google Cloud" },
      { id: "onprem", label: "Our own servers" },
    ],
  },
  {
    id: "providers",
    lever: "Model choice",
    ask: "Any rules on which AI providers you can use?",
    why: "Contracts and policy can narrow the model list.",
    options: [
      { id: "any", label: "No rules" },
      { id: "contracted", label: "Only providers we already have a contract with" },
      { id: "open", label: "Open-source models we host ourselves" },
    ],
  },
  {
    id: "team",
    lever: "Build or buy",
    ask: "Who will build and run it?",
    why: "Decides whether to buy a tool or build your own.",
    options: [
      { id: "buy", label: "No developers: we would buy a tool" },
      { id: "devs", label: "A small development team" },
      { id: "ml", label: "Developers plus data or ML specialists" },
    ],
  },
];

/** The questions Nex may pre-answer from the idea alone. */
export const GUESSABLE = ["volume", "data", "mistakes", "speed"] as const satisfies readonly QuestionId[];

export const questionById = (id: QuestionId) => QUESTIONS.find((q) => q.id === id)!;

/** The questions that apply, given the answers so far. */
export const visibleQuestions = (answers: Answers) => QUESTIONS.filter((q) => !q.when || q.when(answers));

/** Drops answers to questions that no longer apply (for example residency after data changes to public). */
export function pruneAnswers(answers: Answers): Answers {
  const visible = new Set(visibleQuestions(answers).map((q) => q.id));
  return Object.fromEntries(Object.entries(answers).filter(([id]) => visible.has(id as QuestionId))) as Answers;
}

export const allAnswered = (answers: Answers) => visibleQuestions(answers).every((q) => answers[q.id]);

export function answerLabel(id: QuestionId, answer: string | undefined): string {
  if (!answer) return "";
  if (answer === NOT_SURE.id) return NOT_SURE.label;
  return questionById(id).options.find((o) => o.id === answer)?.label ?? "";
}

/** Runs a month for cost estimates: the middle of the chosen range. "Not sure" assumes 5,000. */
export function monthlyRuns(answers: Answers): number {
  return { lt1k: 500, "1k-10k": 5_000, "10k-100k": 50_000, gt100k: 250_000 }[answers.volume ?? ""] ?? 5_000;
}

/** The top of the chosen budget range, or null when there is no ceiling to compare against. */
export function budgetCap(answers: Answers): number | null {
  return { lt500: 500, "500-2k": 2_000, "2k-10k": 10_000 }[answers.budget ?? ""] ?? null;
}

/** The answers as plain lines for an agent or the copied plan: "Scale: 1,000 to 10,000". */
export function answerLines(answers: Answers): string[] {
  return visibleQuestions(answers)
    .filter((q) => answers[q.id])
    .map((q) => `${q.lever}: ${answerLabel(q.id, answers[q.id])}`);
}
