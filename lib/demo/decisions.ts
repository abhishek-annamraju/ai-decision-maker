import type { IconName } from "@/components/ui/Icon";
import { scene, scenesOf, type Beat, type PlayerStep, type Scene } from "@/lib/demo/player";
import { optionMonthly, usd } from "@/lib/flow/cost";
import { FACTORS, type FactorGroup, type LeverId } from "@/lib/flow/questions";
import type { StackOption } from "@/lib/flow/schema";

/**
 * /dummy: how Nex decides, as an animated infographic (and a downloadable video and carousel). One
 * idea, using AI to answer government bids at a fictional firm, meets the decision factors one area at
 * a time, starting with the work itself, and the seven decisions take shape as each area comes in.
 * Most bids may go to AI; a few hold secret government information, so the plan splits. Captions are
 * written for a general audience. Costs are the app's own arithmetic on the options below.
 */

export const STORY_IDEA = "Use AI to answer our government bids";
export const STORY_CONTEXT = "A fictional firm that bids for government work · every factor";
export const STORY_HOOK = "Should AI write your government bid?";
export const STORY_TAKEAWAY = "Good AI decisions aren’t AI everywhere. They’re the right amount of AI for each part, and none where it doesn’t belong.";
export const STORY_SITE = "ai-fitment-checker.vercel.app";
/** The downloads for LinkedIn, rendered from this story by `npm run export:dummy` (see the README). */
export const STORY_FILES = { video: "/media/how-nex-decides.mp4", carousel: "/media/how-nex-decides-carousel.pdf" };

/** Bids a year, and how many hold secret government information. */
export const BIDS = { total: 40, secret: 4 };
const normal = BIDS.total - BIDS.secret;
const ANSWERS = 700;
const BUDGET = "$500 to $2,000 a month";

export const DECISIONS = ["ai", "model", "deploy", "review", "build", "cost", "compliance"] as const;
export type DecisionKey = (typeof DECISIONS)[number];
export const DECISION_INFO: Record<DecisionKey, { name: string; icon: IconName }> = {
  ai: { name: "AI needed?", icon: "idea" },
  model: { name: "Which model?", icon: "chip" },
  deploy: { name: "Where to run it?", icon: "cloud" },
  review: { name: "Human review?", icon: "people" },
  build: { name: "Build or buy?", icon: "box" },
  cost: { name: "What will it cost?", icon: "coins" },
  compliance: { name: "Rules to follow?", icon: "clipboard" },
};

/** The order the areas come in: the work itself first, then what shapes how the work is done. */
export const STORY_GROUPS: FactorGroup[] = ["work", "cost", "data", "risk", "tech", "people"];
export const GROUP_ICONS: Record<FactorGroup, IconName> = { work: "document", cost: "budget", data: "lock", risk: "risk", tech: "gear", people: "people" };
export const GROUP_TITLE: Record<FactorGroup, string> = {
  work: "The work itself",
  cost: "Cost",
  data: "Data & law",
  risk: "Quality & risk",
  tech: "Tech & vendors",
  people: "People",
};
export const GROUP_QUESTION: Record<FactorGroup, string> = {
  work: "What does the work actually involve?",
  cost: "How much of it is there, and what can it cost?",
  data: "What information does it touch, and who says where it can go?",
  risk: "What happens if it's wrong?",
  tech: "What do you already run?",
  people: "Who does the work today, and what will they trust?",
};

/** A count shown as a bar, with both parts in words: bids that may use AI, and those that may not. */
export interface Split {
  ok: number;
  held: number;
  okLabel: string;
  heldLabel: string;
  noun: string;
}
export interface Change {
  value: string;
  why: string;
  split?: Split;
}
export interface StoryStep {
  group: FactorGroup;
  /** What each factor in the area says for this idea. */
  factors: { lever: LeverId; note: string }[];
  changes: Partial<Record<DecisionKey, Change>>;
}

// ------------------------------------------------------------------ the options, priced by the app
const none = { runsPerMonth: 0, inputTokens: 0, outputTokens: 0, usdPerMillionInput: 0, usdPerMillionOutput: 0, usdPerRunOther: 0, usdPerMonthFixed: 0, infraNote: "", priceNote: "Example list price, check before buying" };
/** Drafts one answer: the question plus the best past answers in, a careful answer out. */
export const DRAFT: StackOption = {
  ...none,
  model: "Claude Sonnet 4.6",
  kind: "Mid-size language model",
  when: "Every answer in a normal bid; never the prices, never secret bids.",
  hosting: "Amazon Bedrock, US region",
  deployment: "managed",
  build: "custom",
  why: "Long, careful writing at low volume: quality matters more than price.",
  runsPerMonth: ANSWERS,
  inputTokens: 8000,
  outputTokens: 600,
  usdPerMillionInput: 3,
  usdPerMillionOutput: 15,
};
export const LIBRARY: StackOption = {
  ...none,
  model: "Search over past bids",
  kind: "Search index",
  when: "Always: past answers are found before anything is written.",
  hosting: "Your AWS account, US region",
  deployment: "managed",
  build: "ready",
  why: "Every answer starts from what the firm has said before.",
  usdPerMonthFixed: 60,
  infraNote: "Managed search index",
};
/** What secret bids would need if they had to use AI anyway. */
export const PRIVATE: StackOption = {
  ...none,
  model: "Llama 3.3 70B (open-weight)",
  kind: "Open-weight language model",
  when: "Only if secret bids had to be written with AI.",
  hosting: "Private GPU server inside your network",
  deployment: "private",
  build: "custom",
  why: "Nothing leaves the building, but the GPUs cost money idle or busy.",
  usdPerMonthFixed: 2900,
  infraNote: "Dedicated GPU server, always on",
};
export const BASE_COST = optionMonthly(DRAFT) + optionMonthly(LIBRARY);
export const PRIVATE_COST = BASE_COST + optionMonthly(PRIVATE);

const split: Split = { ok: normal, held: BIDS.secret, okLabel: "normal", heldLabel: "secret", noun: "bids a year" };

export const STORY: StoryStep[] = [
  {
    group: "work",
    factors: [{ lever: "other", note: "Find past answers, write new ones, fill in the price sheet" }],
    changes: {
      ai: { value: "Yes for writing, no for prices", why: "Finding past answers is search, writing needs a language model, and prices are exact maths." },
    },
  },
  {
    group: "cost",
    factors: [
      { lever: "scale", note: `About ${BIDS.total} bids a year, ${ANSWERS} answers a month` },
      { lever: "budget", note: BUDGET },
      { lever: "modelcost", note: "Long, careful answers" },
      { lever: "hype", note: "Bid tools sell AI add-ons per seat" },
    ],
    changes: {
      model: { value: "A strong writing model", why: "At this volume even a top model costs little next to one contract." },
      cost: { value: `About ${usd(BASE_COST)} a month`, why: `${ANSWERS} answers a month on a strong model, plus a ${usd(optionMonthly(LIBRARY))} search of past bids.` },
    },
  },
  {
    group: "data",
    factors: [
      { lever: "data", note: `Mixed: ${normal} normal bids, ${BIDS.secret} with secret information` },
      { lever: "residency", note: "Government data stays in the US" },
      { lever: "sovereignty", note: "Only approved AI providers" },
      { lever: "consent", note: "Staff CVs and client references" },
    ],
    changes: {
      model: { value: "A strong model from an approved US provider", why: "Government buyers limit whose AI may touch their information." },
      deploy: { value: "Split: normal bids vs secret ones", why: "Normal bids: AI in a US cloud the government approves. Secret information can't leave the building.", split },
      compliance: { value: "US-only data, approved AI only", why: "Government rules on where data may go and whose AI may read it." },
      cost: { value: `About ${usd(PRIVATE_COST)} a month`, why: `A private AI just for the secret bids adds ${usd(optionMonthly(PRIVATE))} a month.` },
    },
  },
  {
    group: "risk",
    factors: [
      { lever: "accuracy", note: "One wrong claim can lose the bid" },
      { lever: "audit", note: "Every claim must be traceable" },
      { lever: "fairness", note: "Doesn't judge people" },
    ],
    changes: {
      review: { value: "A person checks every answer", why: "A wrong claim can disqualify the bid, or bind you to something you can't deliver." },
      ai: { value: "Yes for writing, with sources; no for prices", why: "Every drafted answer shows which past bid it came from." },
      compliance: { value: "US-only, approved AI, every claim sourced", why: "Reviewers and auditors can trace each claim back." },
    },
  },
  {
    group: "tech",
    factors: [
      { lever: "hosting", note: "Already on Amazon's US cloud" },
      { lever: "providers", note: "Its AI models are approved" },
      { lever: "speed", note: "Drafts by tomorrow is fine" },
      { lever: "churn", note: "Swap the model any time" },
    ],
    changes: {
      model: { value: DRAFT.model, why: "Approved, US-hosted, and strong at long writing; easy to swap." },
      build: { value: "A small setup on your past bids", why: "Bid tools' AI add-ons charge per seat and can't keep secret bids apart." },
    },
  },
  {
    group: "people",
    factors: [
      { lever: "team", note: "A bid team of five, one developer" },
      { lever: "maintenance", note: "Past answers kept up to date" },
      { lever: "adoption", note: "Cleared staff already write secret bids" },
    ],
    changes: {
      deploy: { value: "US cloud; secret bids: no AI", why: `Cleared staff already write the ${BIDS.secret} secret bids a year. No private AI needed.`, split },
      cost: { value: `${usd(BASE_COST)} a month`, why: `No ${usd(optionMonthly(PRIVATE))}/month private AI for ${BIDS.secret} bids a year.` },
      review: { value: "The bid manager signs off every answer", why: "People decide; AI only drafts." },
    },
  },
];

/** The three things a general viewer should remember. */
export const SURPRISES = [
  { title: "AI never touches the prices", text: "Prices are exact maths. A wrong digit can lose the bid, so rules do it, not AI." },
  { title: "A person signs every answer", text: "AI drafts and shows its sources. The bid manager decides." },
  { title: "Secret bids get no AI at all", text: `A private AI for ${BIDS.secret} bids a year would cost ${usd(optionMonthly(PRIVATE))} a month. Cleared staff already write them.` },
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

export const factorName = (lever: LeverId) => (lever === "other" ? "Nature of the task" : FACTORS[lever].name);

// ------------------------------------------------------------------ the timeline
export const STORY_STEPS: PlayerStep[] = [
  ...STORY.map((s, i) => ({
    n: i + 1,
    title: GROUP_TITLE[s.group],
    short: GROUP_TITLE[s.group],
    icon: GROUP_ICONS[s.group],
    badge: i === 0 ? "Start with the work" : `Factor area ${i + 1} of ${STORY.length}`,
    headline: GROUP_QUESTION[s.group],
    does: s.factors.slice(0, 3).map((f) => factorName(f.lever)),
  })),
  {
    n: STORY.length + 1,
    title: "The recommendation",
    short: "Recommendation",
    icon: "star",
    badge: "All the pieces together",
    headline: "Seven decisions, each with its reasons.",
    does: ["Right amount of AI", "Right model and place", "Right safeguards"],
  },
];

/** "intro" shows the idea and seven open decisions; "factors" lights an area; "decisions" applies its changes. */
export type StoryScene = Scene & { step: number; phase: "intro" | "factors" | "decisions" | "final" };

const SCENES: StoryScene[][] = [
  [
    { ...scene("hook", "spotlight", `Your firm has two weeks to answer a 200-question government bid. ${STORY_HOOK} Seven decisions, one area at a time.`, '[data-story="idea"]'), step: 1, phase: "intro" },
    { ...scene("work-factors", "spotlight", "Start with the work itself. A bid means finding past answers, writing new ones, and filling in the price sheet.", '[data-group="work"]'), step: 1, phase: "factors" },
    { ...scene("work-decisions", "point", "Surprise one: AI writes, but it never touches the prices. Those are exact numbers, and a wrong digit can lose the bid.", '[data-decision="ai"]'), step: 1, phase: "decisions" },
  ],
  [
    { ...scene("cost-factors", "spotlight", `Cost: about ${BIDS.total} bids a year, roughly ${ANSWERS} answers a month. Small volume, big stakes.`, '[data-group="cost"]'), step: 2, phase: "factors" },
    { ...scene("cost-decisions", "point", `So quality beats price: a strong writing model, still only about ${usd(BASE_COST)} a month.`, '[data-decision="model"]'), step: 2, phase: "decisions" },
  ],
  [
    {
      ...scene("data-factors", "spotlight", "Data and law: most bids use everyday information. But a few hold secret government information that can't leave the building.", '[data-group="data"]'),
      step: 3,
      phase: "factors",
    },
    {
      ...scene(
        "data-decisions",
        "point",
        `So the answer splits. Normal bids go to AI in a US cloud the government approves. A private AI just for the secret ones would cost ${usd(PRIVATE_COST)} a month.`,
        '[data-decision="deploy"]'
      ),
      step: 3,
      phase: "decisions",
    },
  ],
  [
    { ...scene("risk-factors", "spotlight", "Quality and risk: one wrong claim can disqualify a bid, or bind you to something you can't deliver.", '[data-group="risk"]'), step: 4, phase: "factors" },
    { ...scene("risk-decisions", "point", "Surprise two: a person checks every answer, and each one shows which past bid it came from.", '[data-decision="review"]'), step: 4, phase: "decisions" },
  ],
  [
    { ...scene("tech-factors", "spotlight", "Tech: the firm already runs on Amazon's US cloud, and the AI models there are approved.", '[data-group="tech"]'), step: 5, phase: "factors" },
    { ...scene("tech-decisions", "point", `That names the model, ${DRAFT.model}, and a small setup on the firm's own past bids instead of a per-seat add-on.`, '[data-decision="model"]'), step: 5, phase: "decisions" },
  ],
  [
    { ...scene("people-factors", "spotlight", "People: a bid team of five, with cleared staff who already write the secret bids.", '[data-group="people"]'), step: 6, phase: "factors" },
    {
      ...scene("people-decisions", "point", `Surprise three: the secret bids get no AI at all. Cleared staff keep writing them, and the cost drops back to ${usd(BASE_COST)} a month.`, '[data-decision="deploy"]'),
      step: 6,
      phase: "decisions",
    },
  ],
  [{ ...scene("final", "spotlight", STORY_TAKEAWAY, '[data-story="decisions"]', { min: 8000 }), step: 7, phase: "final" }],
];

export const STORY_TAGLINE = "How to decide the right amount of AI, one factor at a time.";
/** One continuous picture: the scenes back to back, with no title cards between the areas. */
export const STORY_BEATS: Beat<StoryScene>[] = scenesOf(STORY_STEPS, (n) => SCENES[n - 1] ?? []);
export const STORY_SCENES = SCENES.flat();
