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
      lever: "speed",
      topic: "Draft turnaround",
      icon: "calendar",
      ask: "How fast do first drafts need to be ready?",
      why: "Work that can wait can be batched for less.",
      unit: "",
      options: [
        { label: "Within minutes", amount: null },
        { label: "The same day", amount: null },
        { label: "Within a few days", amount: null },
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
    { label: "Commits the company", from: "task" },
    { label: "Lost bids are costly", from: "answers" },
  ],
  automation: [
    { label: "Fixed file handling", from: "task" },
    { label: "Same-day turnaround", from: "answers" },
  ],
  ml: [
    { label: "Search past answers", from: "task" },
    { label: "30 bids a month", from: "answers" },
    { label: "Internal data on AWS", from: "answers" },
  ],
  llm: [
    { label: "Free-text writing", from: "task" },
    { label: "Lost bids are costly", from: "answers" },
    { label: "Budget under $2,000", from: "answers" },
  ],
  agent: [{ label: "Open-ended actions", from: "task" }],
};

/** What a team putting AI everywhere would use for any step: a frontier model on every call. */
const HASTY: Option = {
  model: "GPT-5 (frontier model)",
  kind: "Frontier language model",
  when: "Every call, whatever the step.",
  hosting: "OpenAI API, US",
  why: "One big model for everything; no design work up front.",
  inputTokens: 4000,
  outputTokens: 800,
  usdPerMillionInput: 1.25,
  usdPerMillionOutput: 10,
  usdPerRunOther: 0,
  priceNote: TEST,
};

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


/** The fixture's options per level, recommended first. */
const STACK: Record<Level, Option[]> = {
  none: [{
    model: "Review checklist in the bid tool",
    kind: "Person + checklist",
    when: "Every answer, before it leaves the team.",
    hosting: "Your existing bid tool",
    why: "A named expert owns what the company commits to.",
    inputTokens: 0,
    outputTokens: 0,
    usdPerMillionInput: 0,
    usdPerMillionOutput: 0,
    usdPerRunOther: 0,
    priceNote: "No running cost",
  }],
  automation: [{
    model: "AWS Step Functions + S3",
    kind: "Workflow",
    when: "Runs for every questionnaire that arrives.",
    hosting: "AWS, US region",
    why: "Moving files between systems is plumbing, not AI.",
    inputTokens: 0,
    outputTokens: 0,
    usdPerMillionInput: 0,
    usdPerMillionOutput: 0,
    usdPerRunOther: 0.0001,
    priceNote: TEST,
  }, {
    model: "Zapier",
    kind: "No-code workflow",
    when: "If the team has no developers to run AWS workflows.",
    hosting: "Zapier cloud, US",
    why: "Quick to set up without code, but costs more per run.",
    inputTokens: 0,
    outputTokens: 0,
    usdPerMillionInput: 0,
    usdPerMillionOutput: 0,
    usdPerRunOther: 0.02,
    priceNote: TEST,
  }],
  ml: [{
    model: "Amazon Titan Text Embeddings V2",
    kind: "Search model",
    when: "Use for every search; no bigger model needed.",
    hosting: "Amazon Bedrock, US region",
    why: "Finds similar past answers quickly and cheaply.",
    inputTokens: 600,
    outputTokens: 0,
    usdPerMillionInput: 0.02,
    usdPerMillionOutput: 0,
    usdPerRunOther: 0,
    priceNote: TEST,
  }, {
    model: "OpenAI text-embedding-3-small",
    kind: "Search model",
    when: "If the company already has an OpenAI agreement.",
    hosting: "OpenAI API, US",
    why: "Similar quality and price; data leaves your AWS account.",
    inputTokens: 600,
    outputTokens: 0,
    usdPerMillionInput: 0.02,
    usdPerMillionOutput: 0,
    usdPerRunOther: 0,
    priceNote: TEST,
  }, {
    model: "BGE-small (open-weight)",
    kind: "Self-hosted search model",
    when: "If data must never leave your own servers.",
    hosting: "Your own GPU server",
    why: "No per-call price, but you run and patch the server.",
    inputTokens: 0,
    outputTokens: 0,
    usdPerMillionInput: 0,
    usdPerMillionOutput: 0,
    usdPerRunOther: 0,
    priceNote: TEST,
  }],
  llm: [{
    model: "Claude Haiku 4.5",
    kind: "Small language model",
    when: "Use by default; send long or unusual questions to a mid-size model.",
    hosting: "Amazon Bedrock, US region",
    why: "Drafts short answers well from the approved text it is given.",
    inputTokens: 3000,
    outputTokens: 400,
    usdPerMillionInput: 1,
    usdPerMillionOutput: 5,
    usdPerRunOther: 0,
    priceNote: TEST,
  }, {
    model: "GPT-5 mini",
    kind: "Small language model",
    when: "If the company prefers OpenAI or already has a contract.",
    hosting: "Azure OpenAI, US region",
    why: "Comparable drafting quality; moves this step outside AWS.",
    inputTokens: 3000,
    outputTokens: 400,
    usdPerMillionInput: 0.25,
    usdPerMillionOutput: 2,
    usdPerRunOther: 0,
    priceNote: TEST,
  }, {
    model: "Claude Sonnet 4.6",
    kind: "Mid-size language model",
    when: "Only if drafts from the small model need heavy edits.",
    hosting: "Amazon Bedrock, US region",
    why: "Better on long, technical questions, at about three times the cost.",
    inputTokens: 3000,
    outputTokens: 400,
    usdPerMillionInput: 3,
    usdPerMillionOutput: 15,
    usdPerRunOther: 0,
    priceNote: TEST,
  }],
  agent: [{
    model: "Claude Sonnet 4.6",
    kind: "Mid-size language model",
    when: "Use for every run; cap the number of actions per run.",
    hosting: "Amazon Bedrock, US region",
    why: "Plans several actions and recovers from errors.",
    inputTokens: 20000,
    outputTokens: 2000,
    usdPerMillionInput: 3,
    usdPerMillionOutput: 15,
    usdPerRunOther: 0,
    priceNote: TEST,
  }],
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
    summary: `${ai} of ${steps.length} steps need a model. Keep a person reviewing every drafted answer before it goes out.`,
    answersSummary: "About 30 questionnaires a month of internal pricing and plans, on AWS, where a wrong answer could lose a bid.",
  };
}

/** The fixture's stack for the given steps at a monthly volume. Also drives the home page video. */
export function fixtureStack(steps: { index: number; level: Level }[], runs: number): ArchitectOutput {
  return {
    items: steps.map((s) => ({
      index: s.index,
      // About 150 questions per questionnaire for the per-question steps; workflows run once per questionnaire.
      options: STACK[s.level].map((o) => ({ ...o, runsPerMonth: s.level === "automation" ? runs : runs * 150 })),
      recommended: 0,
      // AI everywhere: the frontier model runs for every question, even where a person or a rule decides.
      hasty: { ...HASTY, runsPerMonth: runs * 150 },
    })),
    glue: {
      pattern: "A queued workflow: each questionnaire flows through the steps, then waits for review.",
      tools: "AWS Step Functions",
      why: "Simple to run and audit; no agent framework needed.",
    },
    fixedCosts: [{ item: "Vector search index", usdPerMonth: 175, why: "Stores the approved answer library for search." }],
    summary: "Small, cheap models do the reading and drafting; a person approves every answer.",
  };
}

function architectOutput(user: string): ArchitectOutput {
  const steps = tagged<{ index: number; level: Level }[]>(user, "plan");
  const runs = Number(user.match(/<volume>\nAbout ([\d,]+)/)?.[1].replace(/,/g, "") ?? 30);
  return fixtureStack(steps, runs);
}

/** The fixture's report, worded around whatever totals it is sent. */
function reporterOutput(): ReporterOutput {
  return {
    headline: "Nex’s plan does the same job for a fraction of the cost",
    summary:
      "Use small models only where text is read or written, rules and a workflow elsewhere, and keep an expert signing off answers. Putting a frontier model on every step costs several times more and adds review work without better bids. (Test report.)",
    dimensions: REPORT_DIMENSIONS.map((name, i) => ({
      name,
      nex: ["A fraction of the cost", "A few weeks: workflow plus two small models", "Small: prompts and a search index", "Low: people check drafts; rules are exact", "Stays in your AWS account", "Experts keep sign-off", "Swap models per step"][i],
      hasty: ["Several times more each month", "Fastest to demo, slower to make reliable", "Large: one model doing everything", "Higher: confident errors on exact steps", "Sends all content to one provider", "Reviewers check everything", "Tied to one provider"][i],
      better: i === 1 ? "same" : "nex",
    })),
    hastyRisks: ["Confident but wrong answers in exact steps like approvals", "Costs grow with every question as volume rises", "All bid content leaves your cloud for one provider"],
    nextSteps: ["Pilot on five recent questionnaires and time the drafts", "Measure how often drafts need heavy edits", "Review cost after a month against the budget"],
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
                  ? reporterOutput()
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
