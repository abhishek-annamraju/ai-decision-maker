import type { IconName } from "@/components/ui/Icon";
import { HOLD, scene, scenesOf, type Beat, type PlayerStep, type Scene } from "@/lib/demo/player";
import { optionMonthly, usd } from "@/lib/flow/cost";
import { FACTORS, type FactorGroup, type LeverId } from "@/lib/flow/questions";
import type { StackOption } from "@/lib/flow/schema";
import type { Level } from "@/lib/levels";

/**
 * /dummy: how Nex decides, as an animated infographic (and a downloadable video and screenshot carousel). One
 * idea, using AI to answer government bids at a fictional firm, meets the decision factors one area at
 * a time, starting with the work itself, and the seven decisions take shape as each area comes in.
 * Most bids may go to AI; a few hold secret government information, so the plan splits. Captions are
 * written for a general audience. Costs are the app's own arithmetic on the options below.
 */

export const STORY_IDEA = "Use AI to answer our government bids";
export const STORY_CONTEXT = "A fictional firm that bids for government work · every factor";
export const STORY_HOOK = "Should AI write your government bid?";
export const STORY_TAKEAWAY = "Good AI decisions aren’t AI everywhere. They’re the right amount of AI for each part, and none where it doesn’t belong.";
/** The downloads for LinkedIn, recorded from /dummy itself by `npm run export:dummy` (see the README). */
export const STORY_FILES = {
  video: "/media/how-nex-decides.mp4",
  portrait: "/media/how-nex-decides-portrait.mp4",
  carousel: "/media/how-nex-decides-carousel.pdf",
};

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
/** What an area settles about one sub-part: its level of AI, its monthly cost, a short note. */
export interface PartChange {
  level?: Level;
  cost?: number;
  note?: string | null;
}
export interface StoryStep {
  group: FactorGroup;
  /** What each factor in the area says for this idea. */
  factors: { lever: LeverId; note: string }[];
  changes: Partial<Record<DecisionKey, Change>>;
  /** What it settles about the sub-parts, by index into PARTS. */
  parts?: Record<number, PartChange>;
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
export const EXTRACT: StackOption = {
  ...none,
  model: "Document text extraction",
  kind: "Classic ML (document reading)",
  when: "Every page of every tender, as it arrives.",
  hosting: "Amazon Textract, US region",
  deployment: "managed",
  build: "ready",
  why: "Pulls the questions and tables out of the tender's PDFs.",
  runsPerMonth: 500,
  usdPerRunOther: 0.0015,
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
/**
 * The idea, split into sub-parts. Each gets its own level of AI and its own cost: the total is
 * their sum, so only the parts that need a model pay for one.
 */
export const PARTS: { name: string; spoken?: string; level: Level; option: StackOption | null }[] = [
  { name: "Pull the questions out of the tender", spoken: "reading the tender", level: "ml", option: EXTRACT },
  { name: "Find the best past answers", spoken: "searching past bids", level: "ml", option: LIBRARY },
  { name: "Draft each answer", spoken: "drafting", level: "llm", option: DRAFT },
  { name: "Fill in the price sheet", level: "none", option: null },
  { name: "Check and sign off", level: "none", option: null },
  { name: "Assemble the final document", level: "automation", option: null },
];
const DRAFTING = PARTS.findIndex((p) => p.option === DRAFT);
const partCost = (p: (typeof PARTS)[number]) => (p.option ? optionMonthly(p.option) : 0);
export const BASE_COST = PARTS.reduce((t, p) => t + partCost(p), 0);
export const PRIVATE_COST = BASE_COST + optionMonthly(PRIVATE);

const split: Split = { ok: normal, held: BIDS.secret, okLabel: "normal", heldLabel: "secret", noun: "bids a year" };
const withModel = PARTS.filter((p) => p.level === "ml" || p.level === "llm").length;
const free = PARTS.filter((p) => !p.option).length;

export const STORY: StoryStep[] = [
  {
    group: "work",
    factors: [{ lever: "other", note: `${PARTS.length} sub-parts, from reading the tender to the final document` }],
    changes: {
      ai: { value: `For ${withModel} of ${PARTS.length} sub-parts; none for prices`, why: "Classic ML reads the tender and finds past answers, a language model drafts; prices and sign-off need no AI." },
    },
    parts: Object.fromEntries(PARTS.map((p, i) => [i, { level: p.level }])),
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
      cost: { value: `About ${usd(BASE_COST)} a month`, why: `The sum of the sub-parts: only ${PARTS.length - free} of ${PARTS.length} cost anything.` },
    },
    parts: Object.fromEntries(PARTS.map((p, i) => [i, { cost: partCost(p) }])),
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
    parts: { [DRAFTING]: { cost: partCost(PARTS[DRAFTING]) + optionMonthly(PRIVATE), note: "+ private AI for secret bids" } },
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
      ai: { value: `For ${withModel} of ${PARTS.length} sub-parts, with sources; none for prices`, why: "Every drafted answer shows which past bid it came from." },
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
    parts: { [DRAFTING]: { cost: partCost(PARTS[DRAFTING]), note: "secret bids: written by staff" } },
  },
];

/** Each sub-part as it stands after the first `n` steps, and which ones step `n` itself changed. */
export function partsAfter(n: number) {
  const parts = PARTS.map((p) => ({ name: p.name, level: null as Level | null, cost: null as number | null, note: null as string | null }));
  STORY.slice(0, n).forEach((s) => {
    for (const [i, c] of Object.entries(s.parts ?? {})) {
      const p = parts[Number(i)];
      if (c.level !== undefined) p.level = c.level;
      if (c.cost !== undefined) p.cost = c.cost;
      if (c.note !== undefined) p.note = c.note;
    }
  });
  const changed = new Set(Object.keys(STORY[n - 1]?.parts ?? {}).map(Number));
  return { parts, changed };
}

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

/**
 * "title" and "end" are the recording's cards; "intro" shows the idea and seven open decisions;
 * "factors" lights an area; "decisions" applies its changes.
 */
export type StoryScene = Scene & { step: number; phase: "title" | "intro" | "factors" | "decisions" | "final" | "end" };

const priced = PARTS.filter((p) => p.option)
  .sort((a, b) => partCost(b) - partCost(a))
  .map((p) => `${p.spoken} ${usd(partCost(p))}`);

const SCENES: StoryScene[][] = [
  [
    { ...scene("hook", "spotlight", `Your firm has two weeks to answer a 200-question government bid. ${STORY_HOOK}`, '[data-story="idea"]'), step: 1, phase: "intro" },
    {
      ...scene("split", "spotlight", `AI isn't one big switch. First, the idea is split into ${PARTS.length} sub-parts, and each one gets its own decision.`, '[data-story="parts"]'),
      step: 1,
      phase: "intro",
    },
    { ...scene("work-factors", "spotlight", "Start with the work itself: reading the tender, finding past answers, drafting, pricing, signing off, assembling.", '[data-group="work"]'), step: 1, phase: "factors" },
    {
      ...scene("work-decisions", "point", `Each sub-part gets the level of AI it needs. Only one needs a language model: drafting. The prices get none, because a wrong digit can lose the bid.`, '[data-story="parts"]'),
      step: 1,
      phase: "decisions",
    },
  ],
  [
    { ...scene("cost-factors", "spotlight", `Cost: about ${BIDS.total} bids a year, roughly ${ANSWERS} answers a month. Small volume, big stakes.`, '[data-group="cost"]'), step: 2, phase: "factors" },
    { ...scene("cost-decisions", "point", "So quality beats price: drafting gets a strong writing model.", '[data-decision="model"]'), step: 2, phase: "decisions" },
    {
      ...scene("cost-parts", "spotlight", `Then each sub-part is priced on its own: ${priced.join(", ")}. The other ${free} cost nothing. Total: about ${usd(BASE_COST)} a month.`, '[data-story="parts"]'),
      step: 2,
      phase: "decisions",
    },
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
        `So the answer splits. Normal bids go to AI in a US cloud the government approves. A private AI just for drafting the secret ones would cost ${usd(PRIVATE_COST)} a month.`,
        '[data-decision="deploy"]'
      ),
      step: 3,
      phase: "decisions",
    },
  ],
  [
    { ...scene("risk-factors", "spotlight", "Quality and risk: one wrong claim can disqualify a bid, or bind you to something you can't deliver.", '[data-group="risk"]'), step: 4, phase: "factors" },
    { ...scene("risk-decisions", "point", "So a person checks every answer, and each one shows which past bid it came from.", '[data-decision="review"]'), step: 4, phase: "decisions" },
  ],
  [
    { ...scene("tech-factors", "spotlight", "Tech: the firm already runs on Amazon's US cloud, and the AI models there are approved.", '[data-group="tech"]'), step: 5, phase: "factors" },
    { ...scene("tech-decisions", "point", `That names the model, ${DRAFT.model}, and a small setup on the firm's own past bids instead of a per-seat add-on.`, '[data-decision="model"]'), step: 5, phase: "decisions" },
  ],
  [
    { ...scene("people-factors", "spotlight", "People: a bid team of five, with cleared staff who already write the secret bids.", '[data-group="people"]'), step: 6, phase: "factors" },
    {
      ...scene("people-decisions", "point", `So the secret bids get no AI at all. Cleared staff keep writing them, and the cost drops back to ${usd(BASE_COST)} a month.`, '[data-decision="deploy"]'),
      step: 6,
      phase: "decisions",
    },
  ],
  [{ ...scene("final", "spotlight", STORY_TAKEAWAY, '[data-story="decisions"]', { min: 8000 }), step: 7, phase: "final" }],
];

export const STORY_TAGLINE = "How to decide the right amount of AI, one factor at a time.";

/** The recording's cards, shown only when a speed is chosen (see storyBeats). */
export const STORY_CARDS = {
  title: { headline: "Should AI write our government bids?", sub: "Let's decide the right amount of AI, one factor at a time." },
  end: {
    headline: "Good AI decisions aren't AI everywhere. They're the right amount for each part.",
    cta: "Try it on your own idea",
    site: "ai-fitment-checker.vercel.app",
    by: "Abhishek Annamraju",
  },
};
/** Real seconds each card stays up, whatever the speed; and how long a finished caption holds when sped up. */
export const PACE = { title: 2500, end: 3000, hold: 1300, final: 5000 };
/** One continuous picture: the scenes back to back, with no title cards between the areas. */
export const STORY_BEATS: Beat<StoryScene>[] = scenesOf(STORY_STEPS, (n) => SCENES[n - 1] ?? []);
export const STORY_SCENES = SCENES.flat();

/**
 * The timeline at a chosen speed, for recording: the clock runs `speed` times faster, so captions
 * stream and the cursor moves that much faster, but each finished caption still holds PACE.hold of
 * real time, the summary at least PACE.final, and the title and end cards their own real lengths.
 * With no speed, the scripted timeline as the page normally plays it.
 */
export function storyBeats(speed?: number): Beat<StoryScene>[] {
  if (!speed) return STORY_BEATS;
  const real = (ms: number) => ms * speed;
  const card = (id: string, phase: "title" | "end", step: number, ms: number): Beat<StoryScene> => ({
    kind: "scene",
    step,
    ms: real(ms),
    scene: { ...scene(id, "spotlight", ""), ms: real(ms), step, phase },
  });
  const paced = STORY_BEATS.map((b) => {
    if (b.kind !== "scene") return b;
    let ms = b.scene.ms - HOLD + real(PACE.hold);
    if (b.scene.phase === "final") ms = Math.max(ms, real(PACE.final));
    return { ...b, ms, scene: { ...b.scene, ms } };
  });
  return [card("title-card", "title", 1, PACE.title), ...paced, card("end-card", "end", STORY.length + 1, PACE.end)];
}
