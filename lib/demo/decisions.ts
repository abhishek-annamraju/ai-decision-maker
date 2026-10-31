import type { IconName } from "@/components/ui/Icon";
import { DEMO_FACTS, DEMO_STACK } from "@/lib/demo/deltek";
import { scene, scenesOf, type Beat, type PlayerStep, type Scene } from "@/lib/demo/player";
import { optionMonthly, usd } from "@/lib/flow/cost";
import { FACTORS, budgetTextOf, type FactorGroup, type LeverId } from "@/lib/flow/questions";

/**
 * /dummy: how Nex decides, as an animated infographic. One sub-step of the Deltek demo ("Read PM notes
 * for new risks") meets the decision factors one area at a time, starting with the work itself, and
 * the seven decisions take shape as each area comes in. Costs are the app's own arithmetic on the
 * demo's stack.
 */

export const STORY_STEP = "Read PM notes for new risks";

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
}
export interface StoryStep {
  group: FactorGroup;
  /** What each factor in the area says for this sub-step. */
  factors: { lever: LeverId; note: string }[];
  changes: Partial<Record<DecisionKey, Change>>;
}

const notes = DEMO_STACK.items[4];
const nano = notes.options[0];
const vpc = notes.options.find((o) => o.deployment === "private")!;
const budget = budgetTextOf(DEMO_FACTS);

export const STORY: StoryStep[] = [
  {
    group: "work",
    factors: [{ lever: "other", note: "Free-text notes, a page each" }],
    changes: {
      ai: { value: "Language model", why: "Free text needs language understanding; rules can't read it." },
    },
  },
  {
    group: "cost",
    factors: [
      { lever: "scale", note: `${nano.runsPerMonth} notes a month` },
      { lever: "budget", note: budget },
      { lever: "modelcost", note: "Short notes, simple job" },
      { lever: "hype", note: "No vendor add-on needed" },
    ],
    changes: {
      model: { value: "A small language model", why: "Short notes at this volume don't need a frontier model." },
      cost: { value: `About ${usd(optionMonthly(nano))} a month`, why: `${nano.runsPerMonth} runs × ${nano.inputTokens.toLocaleString("en-US")} tokens on a small model.` },
    },
  },
  {
    group: "data",
    factors: [
      { lever: "data", note: "Notes name staff and clients" },
      { lever: "residency", note: "US processing only" },
      { lever: "sovereignty", note: "No origin limit (inferred)" },
      { lever: "consent", note: "State privacy laws" },
    ],
    changes: {
      deploy: { value: "Managed, in your own cloud", why: "Notes name people, so not a public API." },
      compliance: { value: "Privacy law: strip names first", why: "Names are removed before the model reads a note." },
    },
  },
  {
    group: "risk",
    factors: [
      { lever: "accuracy", note: "A wrong flag costs trust" },
      { lever: "audit", note: "Cost figures are audited" },
      { lever: "fairness", note: "Doesn't judge people" },
    ],
    changes: {
      ai: { value: "Language model, quoting its source", why: "Each flag shows the sentence it came from, so it can be checked." },
      review: { value: "The PM confirms each flag", why: "A wrong flag would reach a client." },
      compliance: { value: "Privacy law + DCAA audit trail", why: "The model never touches cost figures; reports log their sources." },
    },
  },
  {
    group: "tech",
    factors: [
      { lever: "hosting", note: "Already on Azure" },
      { lever: "providers", note: "Azure OpenAI allowed" },
      { lever: "speed", note: "Weekly batch is fine" },
      { lever: "churn", note: "Swap the model per step" },
    ],
    changes: {
      model: { value: nano.model, why: "The smallest model in the cloud you already run; easy to swap." },
      deploy: { value: "Azure OpenAI, your tenant", why: `A private GPU endpoint (${vpc.model}) would add ${usd(vpc.usdPerMonthFixed)} a month for no gain.` },
      cost: { value: `${usd(optionMonthly(nano))} a month`, why: `Usage only; no ${usd(vpc.usdPerMonthFixed)}/month GPU endpoint.` },
    },
  },
  {
    group: "people",
    factors: [
      { lever: "team", note: "Buy the model, build the prompt" },
      { lever: "maintenance", note: "Prompt reviewed quarterly" },
      { lever: "adoption", note: "Cautious PMs" },
    ],
    changes: {
      build: { value: "Custom prompt on a managed model", why: "Nothing to host; the team maintains one prompt." },
      review: { value: "The PM confirms each flag and keeps sign-off", why: "Cautious PMs stay in control, so they trust it." },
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
      "What does the step actually do?",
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
    { ...scene("work-factors", "spotlight", `Start with the work itself. The step reads "${STORY_STEP}": free-text notes, about a page each.`, '[data-group="work"]'), step: 1, phase: "factors" },
    { ...scene("work-decisions", "point", "Free text needs language understanding, so AI is needed: a language model, not rules or classic ML.", '[data-decision="ai"]'), step: 1, phase: "decisions" },
  ],
  [
    { ...scene("cost-factors", "spotlight", `Next, cost: ${nano.runsPerMonth} notes a month, a ${budget} budget, and no vendor add-on.`, '[data-group="cost"]'), step: 2, phase: "factors" },
    { ...scene("cost-decisions", "point", `That sizes the model: a small one is enough, at about ${usd(optionMonthly(nano))} a month.`, '[data-decision="model"]'), step: 2, phase: "decisions" },
  ],
  [
    { ...scene("data-factors", "spotlight", "Data and law: the notes name staff and clients, and must be processed in the US.", '[data-group="data"]'), step: 3, phase: "factors" },
    { ...scene("data-decisions", "point", "So it can't go to a public API: it runs in your own cloud, and names are stripped first.", '[data-decision="deploy"]'), step: 3, phase: "decisions" },
  ],
  [
    { ...scene("risk-factors", "spotlight", "Quality and risk: a wrong flag would cost client trust, and cost figures are audited.", '[data-group="risk"]'), step: 4, phase: "factors" },
    { ...scene("risk-decisions", "point", "So the PM confirms every flag, each flag quotes its source, and the model never touches cost figures.", '[data-decision="review"]'), step: 4, phase: "decisions" },
  ],
  [
    { ...scene("tech-factors", "spotlight", "Tech and vendors: the firm already runs Azure, and a weekly batch is fast enough.", '[data-group="tech"]'), step: 5, phase: "factors" },
    { ...scene("tech-decisions", "point", `That names the model: ${nano.model} on Azure OpenAI. A private GPU endpoint would add ${usd(vpc.usdPerMonthFixed)} a month for nothing.`, '[data-decision="model"]'), step: 5, phase: "decisions" },
  ],
  [
    { ...scene("people-factors", "spotlight", "People: buy the model, build only the prompt, and keep cautious PMs in charge.", '[data-group="people"]'), step: 6, phase: "factors" },
    { ...scene("people-decisions", "point", "So the build is one custom prompt on a managed model, and the PM keeps sign-off.", '[data-decision="build"]'), step: 6, phase: "decisions" },
  ],
  [{ ...scene("final", "spotlight", "Every decision now has its reasons: the right level of AI, the right model and place, and the right safeguards.", '[data-story="decisions"]', { min: 7000 }), step: 7, phase: "final" }],
];

export const STORY_TAGLINE = "From the work itself to the right AI decisions, one factor area at a time.";
/** One continuous picture: the scenes back to back, with no title cards between the areas. */
export const STORY_BEATS: Beat<StoryScene>[] = scenesOf(STORY_STEPS, (n) => SCENES[n - 1] ?? []);
export const STORY_SCENES = SCENES.flat();
