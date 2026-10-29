import type { ArchitectOutput } from "@/lib/agents/architect";
import type { PlannerOutput } from "@/lib/agents/planner";
import type { QuestionerOutput } from "@/lib/agents/questioner";
import type { ChatMessage, Callers } from "@/lib/agents/run";
import type { GuideOutput } from "@/lib/agents/guide";
import { REPORT_DIMENSIONS, type ReporterOutput } from "@/lib/agents/reporter";
import type { StackOption } from "@/lib/flow/schema";
import type { SplitterOutput } from "@/lib/agents/splitter";
import type { StepIcon } from "@/components/ui/Icon";
import { usesModel, type Level } from "@/lib/levels";

/**
 * Canned agents for automated tests, local work without an API key and the home page's example video.
 * Served by /api/nex only when AI_FIT_CHECK_FAKE_ANALYSIS=1 is set, and the UI then labels results as
 * test data. Do not set that variable in production. The planner and architect read the steps they are
 * sent, so the fixture follows whatever sub-steps the user picks.
 */
export const FIXTURE_MODEL = "test fixture (no model call)";

export const FIXTURE_IDEA = "Answer RFP and security questionnaires faster";

export const FIXTURE_SPLIT: SplitterOutput = {
  offTopic: false,
  offTopicReason: "",
  title: "RFP answer assistant",
  about: "Helps the proposal team answer RFPs and security questionnaires faster by reusing approved answers, with an expert signing off every response.",
  steps: [
    { name: "Receive the questionnaire", detail: "Import the RFP or security questionnaire file.", core: true, icon: "upload" },
    { name: "Pull out each question", detail: "Split the document into separate questions.", core: true, icon: "document" },
    { name: "Find past approved answers", detail: "Search the library of answers used before.", core: true, icon: "search" },
    { name: "Draft an answer per question", detail: "Write a first draft from approved answers.", core: true, icon: "edit" },
    { name: "Review and approve answers", detail: "An expert checks and signs off each answer.", core: true, icon: "quality" },
    { name: "Track which answers were reused", detail: "Record where each answer went.", core: false, icon: "chart" },
  ],
};

/** Questions written for the RFP idea, the way the Questioner agent would. */
export const FIXTURE_QUESTIONS: QuestionerOutput = {
  questions: [
    {
      lever: "scale",
      topic: "Bids a month",
      icon: "document",
      ask: "How many RFPs and security questionnaires do you answer a month?",
      why: "Volume decides what each answer may cost.",
      unit: "questionnaires",
      options: [
        { label: "Under 10", amount: 5 },
        { label: "10 to 50", amount: 30 },
        { label: "50 to 200", amount: 120 },
        { label: "Over 200", amount: 300 },
      ],
      multi: false,
      suggested: [1],
    },
    {
      lever: "other",
      topic: "Questions per bid",
      icon: "form",
      ask: "How many questions does a typical questionnaire have?",
      why: "Drafting runs once per question.",
      unit: "",
      options: [
        { label: "Under 50", amount: null },
        { label: "50 to 200", amount: null },
        { label: "Over 200", amount: null },
      ],
      multi: false,
      suggested: [1],
    },
    {
      lever: "budget",
      topic: "Monthly budget",
      icon: "calculator",
      ask: "What can you spend each month to run it?",
      why: "It rules some models and hosting in or out.",
      unit: "",
      options: [
        { label: "Under $500", amount: 500 },
        { label: "$500 to $2,000", amount: 2000 },
        { label: "$2,000 to $10,000", amount: 10000 },
        { label: "More than $10,000", amount: null },
      ],
      multi: false,
      suggested: [1],
    },
    {
      lever: "data",
      topic: "Bid content",
      icon: "lock",
      ask: "What kinds of content go into your bids?",
      why: "Sensitive content limits where AI can run.",
      unit: "",
      options: [
        { label: "Public marketing material", amount: null },
        { label: "Internal pricing and plans", amount: null },
        { label: "Controlled government information (CUI)", amount: null },
      ],
      multi: true,
      suggested: [1],
    },
    {
      lever: "accuracy",
      topic: "Cost of a wrong answer",
      icon: "quality",
      ask: "If a wrong answer goes out in a bid, what happens?",
      why: "Decides how closely people review drafts.",
      unit: "",
      options: [
        { label: "We fix it in the next round", amount: 1 },
        { label: "We could lose the bid", amount: 2 },
        { label: "Contract or legal exposure", amount: 3 },
      ],
      multi: false,
      suggested: [1],
    },
    {
      lever: "audit",
      topic: "Answer sources",
      icon: "document",
      ask: "Do buyers ask you to show where each answer came from?",
      why: "Decides whether every draft must cite its source.",
      unit: "",
      options: [
        { label: "Rarely", amount: null },
        { label: "On security questionnaires", amount: null },
        { label: "On every bid", amount: null },
      ],
      multi: false,
      suggested: [1],
    },
    {
      lever: "hosting",
      topic: "Your cloud",
      icon: "data",
      ask: "Where does your company run software today?",
      why: "Using what you have is faster to approve.",
      unit: "",
      options: [
        { label: "AWS", amount: null },
        { label: "Microsoft Azure", amount: null },
        { label: "Google Cloud", amount: null },
        { label: "Our own servers", amount: null },
      ],
      multi: true,
      suggested: [0],
    },
  ],
};

/** A level for any step name, by its first verb, so fixture plans fit user-added steps too. */
export function fixtureLevel(name: string): Level {
  const n = name.toLowerCase();
  if (/^(find|search|match|pull|extract|read|classif|sort)/.test(n)) return "ml";
  if (/^(draft|write|summar|explain|reply)/.test(n)) return "llm";
  if (/^(approve|review|sign|decide|pay)/.test(n)) return "none";
  return "automation";
}

const CARD: Record<Level, { tag: string; example: string; icon: StepIcon }> = {
  none: { tag: "A person decides", example: "Approved by the proposal lead, with two edits.", icon: "quality" },
  automation: { tag: "No model needed", example: "Questionnaire saved to the bid folder and logged.", icon: "upload" },
  ml: { tag: "Find & match", example: "3 similar approved answers found for “data encryption”.", icon: "search" },
  llm: { tag: "Understand & write", example: "“All customer data is encrypted at rest with AES-256.”", icon: "edit" },
  agent: { tag: "Plan & act", example: "Opened a ticket, attached the file and notified the owner.", icon: "gear" },
};

type Option = Omit<StackOption, "runsPerMonth">;
const TEST = "Test data, not a real quote";

const FACTORS: Record<Level, PlannerOutput["steps"][number]["factors"]> = {
  none: [
    { label: "Commits the company", from: "task", lever: "other" },
    { label: "Lost bids are costly", from: "answers", lever: "accuracy" },
    { label: "Sources on record", from: "answers", lever: "audit" },
  ],
  automation: [
    { label: "Fixed file handling", from: "task", lever: "other" },
    { label: "Already on AWS", from: "answers", lever: "hosting" },
  ],
  ml: [
    { label: "Search past answers", from: "task", lever: "other" },
    { label: "30 bids a month", from: "answers", lever: "scale" },
    { label: "Internal data on AWS", from: "answers", lever: "data" },
  ],
  llm: [
    { label: "Free-text writing", from: "task", lever: "other" },
    { label: "Small model is enough", from: "task", lever: "modelcost" },
    { label: "Budget under $2,000", from: "answers", lever: "budget" },
  ],
  agent: [{ label: "Open-ended actions", from: "task", lever: "other" }],
};

/** How the RFP plan weighs every decision factor, asked or not. */
const RATINGS: PlannerOutput["factors"] = [
  { lever: "data", weight: 3, from: "answers", note: "Internal pricing stays in your AWS account, never a public API." },
  { lever: "accuracy", weight: 3, from: "answers", note: "A wrong answer can lose a bid, so an expert signs off." },
  { lever: "modelcost", weight: 3, from: "inferred", note: "Short drafts from approved text need only a small model." },
  { lever: "hosting", weight: 2, from: "answers", note: "Bedrock in your AWS region is quickest to approve." },
  { lever: "scale", weight: 2, from: "answers", note: "About 4,500 questions a month keeps per-call costs small." },
  { lever: "budget", weight: 2, from: "answers", note: "Rules out a frontier model on every question." },
  { lever: "audit", weight: 2, from: "answers", note: "Each draft keeps a link to the approved answer it came from." },
  { lever: "adoption", weight: 2, from: "inferred", note: "Proposal experts keep sign-off, so they stay in control." },
  { lever: "team", weight: 2, from: "inferred", note: "Buy search and models; build only the drafting prompts." },
  { lever: "residency", weight: 1, from: "inferred", note: "US-region processing covers most US buyers." },
  { lever: "churn", weight: 1, from: "inferred", note: "Swap the drafting model per step without a rebuild." },
];

/** A hasty option with the fields every fixture option shares. */
const hastyOption = (o: Pick<Option, "model" | "kind" | "when" | "hosting" | "why" | "inputTokens" | "outputTokens" | "usdPerMillionInput" | "usdPerMillionOutput">): Option => ({
  deployment: "api",
  build: "custom",
  usdPerRunOther: 0,
  usdPerMonthFixed: 0,
  infraNote: "",
  priceNote: TEST,
  ...o,
});

/**
 * What a team putting AI everywhere would use, varied by step the way a real team would: an agent for
 * the plumbing, a vision model for reading, long context instead of search, a frontier model to write,
 * and a model that approves its own work.
 */
function hastyFor(name: string, level: Level): Option {
  const n = name.toLowerCase();
  if (/^(pull|extract|read)/.test(n))
    return hastyOption({ model: "GPT-4o vision", kind: "Vision language model", when: "Reads every page as an image.", hosting: "OpenAI API, US", why: "One model reads any layout; no parsing to set up.", inputTokens: 2500, outputTokens: 300, usdPerMillionInput: 2.5, usdPerMillionOutput: 10 });
  if (/^(find|search|match)/.test(n))
    return hastyOption({ model: "Gemini 2.5 Pro, long context", kind: "Frontier language model", when: "Sends the whole answer library with every question.", hosting: "Google AI API, US", why: "No search index to build; the model reads everything.", inputTokens: 60000, outputTokens: 400, usdPerMillionInput: 1.25, usdPerMillionOutput: 10 });
  if (/^(approve|review|sign|decide|pay)/.test(n))
    return hastyOption({ model: "GPT-5 auto-approval agent", kind: "AI agent", when: "Approves answers it is confident about.", hosting: "OpenAI API, US", why: "Removes the expert from the loop to save time.", inputTokens: 5000, outputTokens: 600, usdPerMillionInput: 1.25, usdPerMillionOutput: 10 });
  if (level === "automation" || level === "none")
    return hastyOption({ model: "LangGraph agent on GPT-5", kind: "Agent framework", when: "Decides what to do with each file.", hosting: "OpenAI API, US", why: "An agent routes files instead of a fixed workflow.", inputTokens: 8000, outputTokens: 1000, usdPerMillionInput: 1.25, usdPerMillionOutput: 10 });
  return hastyOption({ model: "GPT-5", kind: "Frontier language model", when: "Every draft, whatever its length.", hosting: "OpenAI API, US", why: "The biggest model for every answer, no routing.", inputTokens: 4000, outputTokens: 800, usdPerMillionInput: 1.25, usdPerMillionOutput: 10 });
}

const ALTERNATIVES: Record<Level, PlannerOutput["steps"][number]["alternatives"]> = {
  none: [{ level: "automation", tradeoff: "Routes approvals automatically; a person still decides." }],
  automation: [{ level: "none", tradeoff: "Free, but someone moves every file by hand." }],
  ml: [
    { level: "llm", tradeoff: "Copes with odd wording, at several times the cost." },
    { level: "none", tradeoff: "A person searches by hand; slow at volume." },
  ],
  llm: [
    { level: "ml", tradeoff: "Reuses a past answer as is; cheaper, less tailored." },
    { level: "none", tradeoff: "A person writes every draft; the slowest option." },
  ],
  agent: [{ level: "llm", tradeoff: "One draft at a time; safer and cheaper." }],
};

const WHY: Record<Level, string> = {
  none: "A person owns this decision; rules or a checklist support it.",
  automation: "Moving files and records between systems needs no model.",
  ml: "Finding and pulling out text is a mature, cheap model task.",
  llm: "Writing clear answers from source material needs a language model.",
  agent: "Several open-ended actions across systems need an agent.",
};


/** A fixture option: the fields every option has, with no running cost unless given. */
const option = (o: Partial<Option> & Pick<Option, "model" | "kind" | "when" | "hosting" | "deployment" | "build" | "why">): Option => ({
  inputTokens: 0,
  outputTokens: 0,
  usdPerMillionInput: 0,
  usdPerMillionOutput: 0,
  usdPerRunOther: 0,
  usdPerMonthFixed: 0,
  infraNote: "",
  priceNote: TEST,
  ...o,
});

/** The fixture's options per level, recommended first. */
const STACK: Record<Level, Option[]> = {
  none: [
    option({ model: "Review checklist in the bid tool", kind: "Person + checklist", when: "Every answer, before it leaves the team.", hosting: "Your existing bid tool", deployment: "saas", build: "ready", why: "A named expert owns what the company commits to.", priceNote: "No running cost" }),
  ],
  automation: [
    option({ model: "AWS Step Functions + S3", kind: "Workflow", when: "Runs for every questionnaire that arrives.", hosting: "AWS, US region", deployment: "managed", build: "custom", why: "Moving files between systems is plumbing, not AI.", usdPerRunOther: 0.0001 }),
    option({ model: "Zapier", kind: "No-code workflow", when: "If the team has no developers to run AWS workflows.", hosting: "Zapier cloud, US", deployment: "saas", build: "ready", why: "Quick to set up without code, but costs more per run.", usdPerRunOther: 0.02, usdPerMonthFixed: 69, infraNote: "Team plan seats" }),
  ],
  ml: [
    option({ model: "Amazon Titan Text Embeddings V2", kind: "Search model", when: "Use for every search; no bigger model needed.", hosting: "Amazon Bedrock, US region", deployment: "managed", build: "ready", why: "Finds likely matches among past answers quickly and cheaply.", inputTokens: 600, usdPerMillionInput: 0.02 }),
    option({ model: "OpenAI text-embedding-3-small", kind: "Search model", when: "If the company already has an OpenAI agreement.", hosting: "OpenAI API, US", deployment: "api", build: "ready", why: "Similar quality and price; data leaves your AWS account.", inputTokens: 600, usdPerMillionInput: 0.02 }),
    option({ model: "BGE-small (open-weight)", kind: "Self-hosted search model", when: "If data must never leave your own servers.", hosting: "Your own GPU server", deployment: "self-hosted", build: "custom", why: "No per-call price, but you run and patch the server.", usdPerMonthFixed: 390, infraNote: "One small GPU server, always on" }),
  ],
  llm: [
    option({ model: "Claude Haiku 4.5", kind: "Small language model", when: "Use by default; send long or unusual questions to a mid-size model.", hosting: "Amazon Bedrock, US region", deployment: "managed", build: "custom", why: "Drafts short answers well from the approved text it is given.", inputTokens: 3000, outputTokens: 400, usdPerMillionInput: 1, usdPerMillionOutput: 5 }),
    option({ model: "GPT-5 mini", kind: "Small language model", when: "If the company prefers OpenAI or already has a contract.", hosting: "Azure OpenAI, US region", deployment: "managed", build: "custom", why: "Comparable drafting quality; moves this step outside AWS.", inputTokens: 3000, outputTokens: 400, usdPerMillionInput: 0.25, usdPerMillionOutput: 2 }),
    option({ model: "Llama 3.3 70B (open-weight)", kind: "Open-weight language model", when: "If bid content may not reach any model provider.", hosting: "Private endpoint in your AWS VPC", deployment: "private", build: "custom", why: "Content never leaves your network, but the GPUs cost money idle or busy.", usdPerMonthFixed: 2900, infraNote: "Dedicated GPU endpoint in your VPC, always on" }),
  ],
  agent: [
    option({ model: "Claude Sonnet 4.6", kind: "Mid-size language model", when: "Use for every run; cap the number of actions per run.", hosting: "Amazon Bedrock, US region", deployment: "managed", build: "custom", why: "Plans several actions and recovers from errors.", inputTokens: 20000, outputTokens: 2000, usdPerMillionInput: 3, usdPerMillionOutput: 15 }),
  ],
};

/** The JSON inside a <tag>…</tag> of an agent's user message. */
function tagged<T>(user: string, name: string): T {
  const m = user.match(new RegExp(`<${name}>\\n([\\s\\S]*?)\\n</${name}>`));
  return JSON.parse(m?.[1] ?? "[]");
}

function plannerOutput(user: string): PlannerOutput {
  const steps = tagged<{ index: number; name: string }[]>(user, "steps");
  const levels = steps.map((s) => fixtureLevel(s.name));
  const ai = levels.filter(usesModel).length;
  return {
    steps: steps.map((s, i) => ({
      index: s.index,
      level: levels[i],
      why: WHY[levels[i]],
      personChecks: levels[i] === "llm",
      ...CARD[levels[i]],
      alternatives: ALTERNATIVES[levels[i]],
      factors: FACTORS[levels[i]],
    })),
    factors: RATINGS,
    summary: `${ai} of ${steps.length} steps need a model. Keep a person reviewing every drafted answer before it goes out.`,
    answersSummary: "About 30 questionnaires a month of internal pricing and plans, on AWS, where a wrong answer could lose a bid.",
  };
}

/** The fixture's stack for the given steps at a monthly volume. Also drives the home page video. */
export function fixtureStack(steps: { index: number; level: Level; name?: string }[], runs: number): ArchitectOutput {
  const perQuestion = runs * 150;
  const ai = steps.filter((s) => usesModel(s.level)).map((s) => s.index);
  return {
    items: steps.map((s) => ({
      index: s.index,
      // About 150 questions per questionnaire for the per-question steps; workflows run once per questionnaire.
      options: STACK[s.level].map((o) => ({ ...o, runsPerMonth: s.level === "automation" ? runs : perQuestion })),
      recommended: 0,
      hasty: { ...hastyFor(s.name ?? "", s.level), runsPerMonth: perQuestion },
    })),
    glue: {
      pattern: "A queued workflow: each questionnaire flows through the steps, then waits for review.",
      tools: "AWS Step Functions",
      why: "Simple to run and audit; no agent framework needed.",
    },
    fixedCosts: [{ item: "Vector search index", usdPerMonth: 175, why: "Stores the approved answer library for search." }],
    compliance: [
      { name: "SOC 2", applies: "Security questionnaires ask how you control and log access to answers.", action: "Log each answer’s source, drafter and approver.", steps: ai, lever: "audit" },
      { name: "GDPR", applies: "Answers can name EU staff or customer contacts.", action: "Strip personal details before drafting; keep EU data in EU regions.", steps: ai, lever: "consent" },
      { name: "Buyer AI-use clauses", applies: "Some buyers set rules on AI-written answers.", action: "Check each RFP’s terms and flag AI-drafted answers where required.", steps: ai, lever: "audit" },
    ],
    summary: "Small, cheap models do the reading and drafting; a person approves every answer.",
  };
}

function architectOutput(user: string): ArchitectOutput {
  const steps = tagged<{ index: number; level: Level; name: string }[]>(user, "plan");
  const runs = Number(user.match(/<volume>\nAbout ([\d,]+)/)?.[1].replace(/,/g, "") ?? 30);
  return fixtureStack(steps, runs);
}

const WHAT: Record<Level, { what: string; review: string }> = {
  none: { what: "An expert checks each draft against the checklist and signs it off.", review: "The proposal lead, before anything is sent." },
  automation: { what: "Each new questionnaire is filed, logged and queued automatically.", review: "" },
  ml: { what: "Search finds the most similar approved answers as candidates.", review: "Candidates go to the drafter, never straight out." },
  llm: { what: "A small model drafts each answer from the candidates it is given.", review: "An expert edits and approves every draft." },
  agent: { what: "An agent carries out a few capped actions across systems.", review: "A person approves anything it sends." },
};

/** The fixture's report, worded around whatever steps it is sent. */
function reporterOutput(user: string): ReporterOutput {
  const steps = tagged<{ index: number; level: Level }[]>(user, "steps");
  return {
    verdict: "safeguards",
    headline: "A strong fit for targeted AI, with an expert signing off",
    subline: "Use small models only where text is read or written, a workflow elsewhere, and keep an expert approving every answer. (Test report.)",
    caution: "Never let a draft reach a buyer without expert sign-off.",
    nexLine: "Most of this is plumbing. Spend on AI only where it reads or writes, and keep your experts in charge.",
    steps: steps.map((s) => ({ index: s.index, ...WHAT[s.level] })),
    dimensions: REPORT_DIMENSIONS.map((name, i) => ({
      name,
      nex: ["A fraction of the cost", "A few weeks: workflow plus two small models", "Small: prompts and a search index", "Low: people check drafts; rules are exact", "Stays in your AWS account", "Experts keep sign-off", "Swap models per step"][i],
      hasty: ["Several times more each month", "Fastest to demo, slower to make reliable", "Large: several models doing everything", "Higher: confident errors on exact steps", "Content spread across three providers", "Reviewers check everything", "Tied to several providers"][i],
      better: i === 1 ? "hasty" : "nex",
    })),
    bottomLine: "AI everywhere demos faster, but Nex’s plan is cheaper to run, easier to audit and keeps experts in control.",
    risks: [
      { title: "Unchecked drafts", risk: "A confident but wrong answer could commit the company in a bid.", action: "Require expert approval in the bid tool before export.", consider: "Who signs off when the expert is away?" },
      { title: "Stale answer library", risk: "Search can only find what the library holds; old answers mislead.", action: "Give every library answer an owner and a review date.", consider: "Retire answers older than a year." },
      { title: "Personal data in drafts", risk: "Answers can carry names of staff or customer contacts.", action: "Strip personal details before drafting and log what was removed.", consider: "Confirm GDPR needs with legal." },
    ],
    plan: [
      { when: "Week 1", goal: "Set up and baseline", tasks: ["Load 200 approved answers into the search index", "Time how long five recent questionnaires took by hand"] },
      { when: "Weeks 2–3", goal: "Pilot on live bids", tasks: ["Draft answers for three live questionnaires", "Track how many drafts need heavy edits", "Collect reviewer feedback weekly"] },
      { when: "Week 4", goal: "Decide on rollout", tasks: ["Compare time and cost against the baseline", "Decide: roll out, adjust or stop"] },
    ],
    assumptions: ["About 150 questions per questionnaire.", "List prices from the test data, not a quote.", "The approved answer library is up to date."],
  };
}

/** Ask Nex in the fixture: explains, and proposes a change when asked to change or switch something. */
function guideOutput(messages: ChatMessage[]): GuideOutput {
  const turns = messages.filter((m) => m.role === "user");
  // The first turn carries the card inside <card> tags; only the user's own words count.
  const last = (turns.at(-1)?.content ?? "").replace(/<card>[\s\S]*<\/card>/, "");
  const stack = /Mode: stack/.test(messages[0]?.content ?? "");
  const wantsChange = /\b(change|switch|use|instead)\b/i.test(last);
  const reply = wantsChange
    ? `Here’s the change. ${stack ? "GPT-5 mini drafts about as well and costs less here, but moves this step to Azure." : "A person could do this step, but it gets slow at volume."} Apply it below if you’re happy. (Test reply ${turns.length}.)`
    : `Good question. This card’s choice comes from what the step has to do, not from what is fashionable. If you want it cheaper, try the option below it and see what breaks first. (Test reply ${turns.length}, not a live answer.)`;
  if (!wantsChange) return { reply, change: null };
  return stack
    ? { reply, change: { summary: "Switch to GPT-5 mini", level: null, tool: { ...STACK.llm[1], runsPerMonth: 4500, priceNote: "List price from Nex, check before buying" } } }
    : { reply, change: { summary: "Let a person do this step", level: "none", tool: null } };
}

export function fixtureCallers(delayMs = 350): Callers {
  const pause = () => new Promise((r) => setTimeout(r, delayMs));
  return {
    async structured(spec, user, onText) {
      const text = typeof user === "string" ? user : user.map((m) => m.content).join("\n");
      const output =
        spec.id === "splitter"
          ? FIXTURE_SPLIT
          : spec.id === "questioner"
            ? FIXTURE_QUESTIONS
            : spec.id === "planner"
              ? plannerOutput(text)
              : spec.id === "guide"
                ? guideOutput(typeof user === "string" ? [{ role: "user", content: user }] : user)
                : spec.id === "reporter"
                  ? reporterOutput(text)
                  : architectOutput(text);
      const json = JSON.stringify(output);
      // Stream it in a few chunks, like the real model, so live progress is exercised too.
      for (let i = 1; i <= 4; i++) {
        await pause();
        onText?.(json.slice(0, Math.ceil((json.length * i) / 4)));
      }
      return { output: spec.schema!.parse(output) as never, model: FIXTURE_MODEL };
    },
    async research(_spec, user, onSearch) {
      await pause();
      if (user.includes("list prices")) onSearch("Amazon Bedrock pricing per million tokens");
      await pause();
      return { notes: "No research needed.", sources: [] };
    },
  };
}
