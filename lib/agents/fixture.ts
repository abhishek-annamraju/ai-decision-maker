import type { ArchitectOutput } from "@/lib/agents/architect";
import type { PlannerOutput } from "@/lib/agents/planner";
import type { Callers } from "@/lib/agents/run";
import type { SplitterOutput } from "@/lib/agents/splitter";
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
    { name: "Receive the questionnaire", detail: "Import the RFP or security questionnaire file.", core: true },
    { name: "Pull out each question", detail: "Split the document into separate questions.", core: true },
    { name: "Find past approved answers", detail: "Search the library of answers used before.", core: true },
    { name: "Draft an answer per question", detail: "Write a first draft from approved answers.", core: true },
    { name: "Review and approve answers", detail: "An expert checks and signs off each answer.", core: true },
    { name: "Track which answers were reused", detail: "Record where each answer went.", core: false },
  ],
  guesses: { volume: "lt1k", data: "internal", mistakes: "costly", speed: "minutes" },
};

/** A level for any step name, by its first verb, so fixture plans fit user-added steps too. */
export function fixtureLevel(name: string): Level {
  const n = name.toLowerCase();
  if (/^(find|search|match|pull|extract|read|classif|sort)/.test(n)) return "ml";
  if (/^(draft|write|summar|explain|reply)/.test(n)) return "llm";
  if (/^(approve|review|sign|decide|pay)/.test(n)) return "none";
  return "automation";
}

const WHY: Record<Level, string> = {
  none: "A person owns this decision; rules or a checklist support it.",
  automation: "Moving files and records between systems needs no model.",
  ml: "Finding and pulling out text is a mature, cheap model task.",
  llm: "Writing clear answers from source material needs a language model.",
  agent: "Several open-ended actions across systems need an agent.",
};

const STACK: Record<"ml" | "llm" | "agent", Omit<ArchitectOutput["items"][number], "index" | "runsPerMonth">> = {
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
    steps: steps.map((s, i) => ({ index: s.index, level: levels[i], why: WHY[levels[i]], personChecks: levels[i] === "llm" })),
    summary: `${ai} of ${steps.length} steps need a model. Keep a person reviewing every drafted answer before it goes out.`,
  };
}

/** The fixture's stack for the given AI steps at a monthly volume. Also drives the home page video. */
export function fixtureStack(aiSteps: { index: number; level: Level }[], runs: number): ArchitectOutput {
  return {
    items: aiSteps.map((s) => ({
      index: s.index,
      ...STACK[s.level as "ml" | "llm" | "agent"],
      // About 150 questions per questionnaire for the per-question steps.
      runsPerMonth: runs * 150,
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
  const aiSteps = tagged<{ index: number; level: Level }[]>(user, "ai-steps");
  const runs = Number(user.match(/<volume>\n([\d,]+)/)?.[1].replace(/,/g, "") ?? 500);
  return fixtureStack(aiSteps, runs);
}

export function fixtureCallers(delayMs = 350): Callers {
  const pause = () => new Promise((r) => setTimeout(r, delayMs));
  return {
    async structured(spec, user, onText) {
      const output = spec.id === "splitter" ? FIXTURE_SPLIT : spec.id === "planner" ? plannerOutput(user) : architectOutput(user);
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
