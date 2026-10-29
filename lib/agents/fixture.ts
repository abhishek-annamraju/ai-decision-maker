import type { ArchitectOutput } from "@/lib/agents/architect";
import type { PlannerOutput } from "@/lib/agents/planner";
import type { QuestionerOutput } from "@/lib/agents/questioner";
import type { Callers } from "@/lib/agents/run";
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

const WHY: Record<Level, string> = {
  none: "A person owns this decision; rules or a checklist support it.",
  automation: "Moving files and records between systems needs no model.",
  ml: "Finding and pulling out text is a mature, cheap model task.",
  llm: "Writing clear answers from source material needs a language model.",
  agent: "Several open-ended actions across systems need an agent.",
};

const STACK: Record<Level, Omit<ArchitectOutput["items"][number], "index" | "runsPerMonth">> = {
  none: {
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
  },
  automation: {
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
    priceNote: "Test data, not a real quote",
  },
  ml: {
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
    priceNote: "Test data, not a real quote",
  },
  llm: {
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
    priceNote: "Test data, not a real quote",
  },
  agent: {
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
    priceNote: "Test data, not a real quote",
  },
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
    steps: steps.map((s, i) => ({ index: s.index, level: levels[i], why: WHY[levels[i]], personChecks: levels[i] === "llm", ...CARD[levels[i]] })),
    summary: `${ai} of ${steps.length} steps need a model. Keep a person reviewing every drafted answer before it goes out.`,
  };
}

/** The fixture's stack for the given steps at a monthly volume. Also drives the home page video. */
export function fixtureStack(steps: { index: number; level: Level }[], runs: number): ArchitectOutput {
  return {
    items: steps.map((s) => ({
      index: s.index,
      ...STACK[s.level],
      // About 150 questions per questionnaire for the per-question steps; workflows run once per questionnaire.
      runsPerMonth: s.level === "automation" ? runs : runs * 150,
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

export function fixtureCallers(delayMs = 350): Callers {
  const pause = () => new Promise((r) => setTimeout(r, delayMs));
  return {
    async structured(spec, user, onText) {
      const output =
        spec.id === "splitter"
          ? FIXTURE_SPLIT
          : spec.id === "questioner"
            ? FIXTURE_QUESTIONS
            : spec.id === "planner"
              ? plannerOutput(user)
              : architectOutput(user);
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
    async chat(_spec, messages, onDelta) {
      const reply = `Good question. This card’s level comes from what the step has to do, not from what is fashionable. If you want it cheaper, try the level below and see what breaks first. (Test reply ${messages.filter((m) => m.role === "user").length}, not a live answer.)`;
      for (const word of reply.split(/(?<= )/)) {
        await new Promise((r) => setTimeout(r, Math.min(delayMs, 40)));
        onDelta(word);
      }
      return { text: reply, model: FIXTURE_MODEL };
    },
  };
}
