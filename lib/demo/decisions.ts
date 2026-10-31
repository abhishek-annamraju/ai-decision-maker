import type { IconName } from "@/components/ui/Icon";
import { scene, scenesOf, type Beat, type PlayerStep, type Scene } from "@/lib/demo/player";
import { optionMonthly, usd } from "@/lib/flow/cost";
import { FACTORS, type FactorGroup, type LeverId } from "@/lib/flow/questions";
import type { StackOption } from "@/lib/flow/schema";

/**
 * /dummy: how Nex decides, as an animated infographic. One idea, a chat interface over a fictional
 * software company's critical bug tracker, meets the decision factors one area at a time, starting
 * with the work itself, and the seven decisions take shape as each area comes in. Most customers'
 * tickets may go to a model; a few customers' contracts forbid it, so the plan splits by customer.
 * Costs are the app's own arithmetic on the options below.
 */

export const STORY_IDEA = "Build a chat interface over our internal critical bug tracker";
export const STORY_CONTEXT = "One idea at a fictional software company, every factor";

/** The customers whose tickets are in the tracker, and how many forbid AI providers in their contracts. */
export const CUSTOMERS = { total: 40, restricted: 3 };
const fine = CUSTOMERS.total - CUSTOMERS.restricted;
const QUESTIONS = 6000;
const BUDGET = "$500 to $2,000";

export const DECISIONS = ["ai", "model", "deploy", "review", "build", "cost", "compliance"] as const;
export type DecisionKey = (typeof DECISIONS)[number];
export const DECISION_INFO: Record<DecisionKey, { name: string; icon: IconName }> = {
  ai: { name: "AI needed?", icon: "idea" },
  model: { name: "Which model?", icon: "chip" },
  deploy: { name: "Where to deploy?", icon: "cloud" },
  review: { name: "Human review?", icon: "people" },
  build: { name: "Build or buy?", icon: "box" },
  cost: { name: "What will it cost?", icon: "coins" },
  compliance: { name: "Compliance?", icon: "clipboard" },
};

/** The order the areas come in: the work itself first, then what shapes how the work is done. */
export const STORY_GROUPS: FactorGroup[] = ["work", "cost", "data", "risk", "tech", "people"];
export const GROUP_ICONS: Record<FactorGroup, IconName> = { work: "document", cost: "budget", data: "lock", risk: "risk", tech: "gear", people: "people" };

export interface Change {
  value: string;
  why: string;
  /** Shown as a bar: customers whose tickets may reach a model, and those whose may not. */
  split?: { fine: number; restricted: number };
}
export interface StoryStep {
  group: FactorGroup;
  /** What each factor in the area says for this idea. */
  factors: { lever: LeverId; note: string }[];
  changes: Partial<Record<DecisionKey, Change>>;
}

// ------------------------------------------------------------------ the options, priced by the app
const none = { runsPerMonth: 0, inputTokens: 0, outputTokens: 0, usdPerMillionInput: 0, usdPerMillionOutput: 0, usdPerRunOther: 0, usdPerMonthFixed: 0, infraNote: "", priceNote: "Example list price, check before buying" };
/** Answers a question from the few tickets search found: the question plus five tickets in, a short answer out. */
export const CHAT: StackOption = {
  ...none,
  model: "Claude Haiku 4.5",
  kind: "Small language model",
  when: "Every question about tickets the asker may see, except restricted customers'.",
  hosting: "Amazon Bedrock, your AWS account",
  deployment: "managed",
  build: "custom",
  why: "Short answers over a few tickets are light work for a small model.",
  runsPerMonth: QUESTIONS,
  inputTokens: 6000,
  outputTokens: 400,
  usdPerMillionInput: 1,
  usdPerMillionOutput: 5,
};
export const INDEX: StackOption = {
  ...none,
  model: "Vector index",
  kind: "Search index",
  when: "Always: search finds the tickets before anything answers.",
  hosting: "Your AWS account",
  deployment: "managed",
  build: "ready",
  why: "About 2,000 critical bugs, refreshed every five minutes.",
  usdPerMonthFixed: 60,
  infraNote: "Managed search index",
};
/** What restricted customers' tickets would need if they had to reach a model anyway. */
export const PRIVATE: StackOption = {
  ...none,
  model: "Llama 3.3 70B (open-weight)",
  kind: "Open-weight language model",
  when: "Only if restricted tickets had to be read by a model.",
  hosting: "Private GPU endpoint in your network",
  deployment: "private",
  build: "custom",
  why: "Tickets never leave your network, but the GPUs cost money idle or busy.",
  usdPerMonthFixed: 2900,
  infraNote: "Dedicated GPU endpoint, always on",
};
export const BASE_COST = optionMonthly(CHAT) + optionMonthly(INDEX);
export const PRIVATE_COST = BASE_COST + optionMonthly(PRIVATE);

export const STORY: StoryStep[] = [
  {
    group: "work",
    factors: [{ lever: "other", note: "Plain-English questions over ~2,000 critical bugs" }],
    changes: {
      ai: { value: "Search + a language model", why: "Finding the right bugs is search; answering in plain English needs a language model." },
    },
  },
  {
    group: "cost",
    factors: [
      { lever: "scale", note: `${QUESTIONS.toLocaleString("en-US")} questions a month` },
      { lever: "budget", note: BUDGET },
      { lever: "modelcost", note: "Short answers, a few tickets each" },
      { lever: "hype", note: "The tracker's AI add-on can't split by customer" },
    ],
    changes: {
      model: { value: "A small language model", why: "Short answers over a few retrieved tickets don't need a frontier model." },
      cost: {
        value: `About ${usd(BASE_COST)} a month`,
        why: `${QUESTIONS.toLocaleString("en-US")} questions × ${CHAT.inputTokens.toLocaleString("en-US")} tokens on a small model, plus a ${usd(optionMonthly(INDEX))} search index.`,
      },
    },
  },
  {
    group: "data",
    factors: [
      { lever: "data", note: `Mixed: ${fine} customers fine, ${CUSTOMERS.restricted} confidential` },
      { lever: "residency", note: "No region rule" },
      { lever: "sovereignty", note: "No origin limit (inferred)" },
      { lever: "consent", note: `${CUSTOMERS.restricted} contracts forbid AI providers` },
    ],
    changes: {
      ai: { value: "Language model, but not for every customer", why: `${CUSTOMERS.restricted} of ${CUSTOMERS.total} customers' contracts forbid sending their data to an AI provider.` },
      deploy: {
        value: "Split by customer",
        why: `${fine} customers: a managed model in your cloud. ${CUSTOMERS.restricted} restricted: their tickets stay in your network.`,
        split: { fine, restricted: CUSTOMERS.restricted },
      },
      compliance: { value: "Customer contracts: tag every ticket", why: "Each ticket carries its customer's AI terms; restricted ones are filtered out before the model." },
      cost: { value: `About ${usd(PRIVATE_COST)} a month`, why: `A private GPU model for the restricted tickets adds ${usd(optionMonthly(PRIVATE))}.` },
    },
  },
  {
    group: "risk",
    factors: [
      { lever: "accuracy", note: "A wrong “fixed” misleads a customer" },
      { lever: "audit", note: "Who asked what is logged" },
      { lever: "fairness", note: "Doesn't judge people" },
    ],
    changes: {
      review: { value: "Answers cite their tickets", why: "A wrong status could reach a customer, so every answer links the tickets it used." },
      compliance: { value: "Customer contracts + access log", why: "Answers use only tickets the asker can open, and every question is logged." },
    },
  },
  {
    group: "tech",
    factors: [
      { lever: "hosting", note: "AWS, plus the tracker’s fields API" },
      { lever: "providers", note: "Bedrock approved" },
      { lever: "speed", note: "Answers in seconds" },
      { lever: "churn", note: "Swap the model per route" },
    ],
    changes: {
      model: { value: CHAT.model, why: "Approved on Bedrock, already in your AWS account; easy to swap." },
      deploy: {
        value: "Bedrock for most; restricted: fields only",
        why: "Status, owner and fix version answer most questions about restricted tickets, with no model at all.",
        split: { fine, restricted: CUSTOMERS.restricted },
      },
      cost: { value: `${usd(BASE_COST)} a month`, why: `No ${usd(optionMonthly(PRIVATE))}/month GPU endpoint for ${CUSTOMERS.restricted} customers.` },
    },
  },
  {
    group: "people",
    factors: [
      { lever: "team", note: "Two engineers, part-time" },
      { lever: "maintenance", note: "Index refreshes every 5 minutes" },
      { lever: "adoption", note: "Engineers trust ticket links, not prose" },
    ],
    changes: {
      build: { value: "Custom search on a managed model", why: "A permission-aware connector to the tracker; nothing to host." },
      review: { value: "Engineers confirm before telling a customer", why: "The chat never posts to customers; engineers check the linked tickets." },
    },
  },
];

/** Every decision as it stands after the first `n` steps, with the step that last changed it and what it was before. */
export function stateAfter(n: number) {
  const out: Partial<Record<DecisionKey, Change & { by: FactorGroup[]; was: string | null; step: number }>> = {};
  STORY.slice(0, n).forEach((s, i) => {
    for (const k of DECISIONS) {
      const c = s.changes[k];
      if (!c) continue;
      const prev = out[k];
      out[k] = { ...c, by: [...(prev?.by ?? []), s.group], was: prev && prev.value !== c.value ? prev.value : null, step: i };
    }
  });
  return out;
}

/** The factor areas each decision draws on in this story, for the arrows. */
export const factorName = (lever: LeverId) => (lever === "other" ? "Nature of the task" : FACTORS[lever].name);

// ------------------------------------------------------------------ the timeline
const GROUP_TITLE: Record<FactorGroup, string> = {
  work: "The work itself",
  cost: "Cost",
  data: "Data & law",
  risk: "Quality & risk",
  tech: "Tech & vendors",
  people: "People",
};

export const STORY_STEPS: PlayerStep[] = [
  ...STORY.map((s, i) => ({
    n: i + 1,
    title: GROUP_TITLE[s.group],
    short: GROUP_TITLE[s.group],
    icon: GROUP_ICONS[s.group],
    badge: i === 0 ? "Start with the work" : `Factor area ${i + 1} of ${STORY.length}`,
    headline: [
      "What does the idea actually do?",
      "What can it cost, at this volume?",
      "What data does it touch, and where?",
      "What happens if it's wrong?",
      "What do you already run?",
      "Who builds it, and will people trust it?",
    ].at(i)!,
    does: s.factors.slice(0, 3).map((f) => factorName(f.lever)),
  })),
  {
    n: STORY.length + 1,
    title: "The recommendation",
    short: "Recommendation",
    icon: "star",
    badge: "All the pieces together",
    headline: "Seven decisions, each with its reasons.",
    does: ["Right level of AI", "Right model and place", "Right safeguards"],
  },
];

export type StoryScene = Scene & { step: number; phase: "factors" | "decisions" | "final" };

const SCENES: StoryScene[][] = [
  [
    { ...scene("work-factors", "spotlight", `Start with the work itself: "${STORY_IDEA}". Plain-English questions over about 2,000 critical bugs.`, '[data-group="work"]'), step: 1, phase: "factors" },
    { ...scene("work-decisions", "point", "Finding the right bugs is search; answering in plain English needs a language model. So AI is needed.", '[data-decision="ai"]'), step: 1, phase: "decisions" },
  ],
  [
    { ...scene("cost-factors", "spotlight", `Next, cost: about ${QUESTIONS.toLocaleString("en-US")} questions a month, a ${BUDGET} budget, and short answers over a few tickets.`, '[data-group="cost"]'), step: 2, phase: "factors" },
    { ...scene("cost-decisions", "point", `That sizes the model: a small one is enough, about ${usd(BASE_COST)} a month with the search index.`, '[data-decision="model"]'), step: 2, phase: "decisions" },
  ],
  [
    {
      ...scene("data-factors", "spotlight", `Data and law, where it gets interesting: most customers' tickets are fine to send to a model, but ${CUSTOMERS.restricted} of ${CUSTOMERS.total} customers' contracts forbid it.`, '[data-group="data"]'),
      step: 3,
      phase: "factors",
    },
    {
      ...scene("data-decisions", "point", `So the plan splits by customer: restricted tickets stay in your network. A private GPU model for them would take the cost to ${usd(PRIVATE_COST)} a month.`, '[data-decision="deploy"]'),
      step: 3,
      phase: "decisions",
    },
  ],
  [
    { ...scene("risk-factors", "spotlight", "Quality and risk: a wrong “fixed” could reach a customer, and people may only see tickets they can open.", '[data-group="risk"]'), step: 4, phase: "factors" },
    { ...scene("risk-decisions", "point", "So every answer cites its tickets, uses only what the asker can open, and every question is logged.", '[data-decision="review"]'), step: 4, phase: "decisions" },
  ],
  [
    { ...scene("tech-factors", "spotlight", "Tech and vendors: you already run AWS, Bedrock is approved, and the tracker's API gives each ticket's status, owner and fix version.", '[data-group="tech"]'), step: 5, phase: "factors" },
    {
      ...scene("tech-decisions", "point", `That changes the restricted route: those fields answer most questions with no model at all. Back to ${usd(BASE_COST)} a month, on ${CHAT.model}.`, '[data-decision="deploy"]'),
      step: 5,
      phase: "decisions",
    },
  ],
  [
    { ...scene("people-factors", "spotlight", "People: two engineers part-time, and engineers trust ticket links more than prose.", '[data-group="people"]'), step: 6, phase: "factors" },
    { ...scene("people-decisions", "point", "So the build is a permission-aware search on a managed model, and engineers confirm before telling a customer.", '[data-decision="build"]'), step: 6, phase: "decisions" },
  ],
  [
    {
      ...scene("final", "spotlight", "Every decision now has its reasons, including a different route for confidential customers than for everyone else.", '[data-story="decisions"]', { min: 7000 }),
      step: 7,
      phase: "final",
    },
  ],
];

export const STORY_TAGLINE = "From the work itself to the right AI decisions, one factor area at a time.";
/** One continuous picture: the scenes back to back, with no title cards between the areas. */
export const STORY_BEATS: Beat<StoryScene>[] = scenesOf(STORY_STEPS, (n) => SCENES[n - 1] ?? []);
export const STORY_SCENES = SCENES.flat();
