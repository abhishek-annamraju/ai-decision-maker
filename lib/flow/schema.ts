import { z } from "zod";
import { LEVER_IDS, type LeverId, type Question } from "@/lib/flow/questions";
import type { StepIcon } from "@/components/ui/Icon";
import { LEVEL_IDS, type Level } from "@/lib/levels";

export const IDEA_MIN = 12;
export const IDEA_MAX = 400;
export const STEP_NAME_MAX = 80;
export const MAX_STEPS = 8;
export const MAX_QUESTIONS = 8;
export const CHAT_MESSAGE_MAX = 600;
export const CHAT_TURNS_MAX = 12;
export const CHAT_CONTEXT_MAX = 2400;

/** Step 2's result: the sub-steps Nex suggests, and a short read of what the idea is about. */
export interface SplitResult {
  title: string;
  about: string;
  steps: { name: string; detail: string; core: boolean; icon: StepIcon }[];
}

/** Step 3's questions, written for the idea, each with Nex's pick. */
export interface AskResult {
  questions: Question[];
}

/** A change Nex proposes in an Ask Nex chat, applied only when the user accepts it. */
export interface ChatChange {
  summary: string;
  /** On the plan: a different level for this step. */
  level: Level | null;
  /** On the tech stack: a different tool or model for this step. */
  tool: StackOption | null;
}

/** An "Ask Nex" reply, with an optional change to the card. */
export interface ChatResult {
  reply: string;
  change: ChatChange | null;
}

export interface Source {
  title: string;
  url: string;
}

/** A short tag for what settled a step's level: from the user's answers, or from the work itself. */
export interface DecisionFactor {
  label: string;
  from: "answers" | "task";
  /** The decision factor (lever) it belongs to; "other" for something about the work itself. */
  lever: LeverId;
}

/** How much one decision factor shaped the whole plan, in Nex's judgment (not a measurement). */
export interface FactorRating {
  lever: LeverId;
  /** 3 decided levels or tools, 2 shaped them, 1 checked with little effect. */
  weight: 1 | 2 | 3;
  /** Settled by the user's answers, or inferred by Nex from the idea. */
  from: "answers" | "inferred";
  note: string;
}

/** Another level that would also work for a step, with what it trades. */
export interface LevelOption {
  level: Level;
  tradeoff: string;
}

/** Step 4's result, one entry per chosen sub-step in the same order. */
export interface PlanResult {
  steps: {
    /** Nex's recommended level. */
    level: Level;
    why: string;
    personChecks: boolean;
    tag: string;
    example: string;
    icon: StepIcon;
    /** Up to two other levels that would also work. */
    alternatives: LevelOption[];
    /** The decision factors that settled the level, as short tags. */
    factors: DecisionFactor[];
  }[];
  /** Every factor that bears on the idea, rated. */
  factors: FactorRating[];
  summary: string;
  /** What the user's answers add up to, in a sentence. */
  answersSummary: string;
  sources: Source[];
}

/** Where an option runs, from least to most infrastructure of your own. */
export const DEPLOYMENTS = ["saas", "api", "managed", "private", "self-hosted"] as const;
export type Deployment = (typeof DEPLOYMENTS)[number];
export const DEPLOYMENT_NAMES: Record<Deployment, string> = {
  saas: "Existing tool",
  api: "Public API",
  managed: "Managed, in your cloud",
  private: "Private cloud network",
  "self-hosted": "Self-hosted",
};

/** One way to build a step: a tool, service or model, where it runs, and its cost inputs. */
export interface StackOption {
  model: string;
  kind: string;
  when: string;
  hosting: string;
  deployment: Deployment;
  /** Ready-made (an existing product, connector or API, configured) or custom code the team maintains. */
  build: "ready" | "custom";
  why: string;
  runsPerMonth: number;
  inputTokens: number;
  outputTokens: number;
  usdPerMillionInput: number;
  usdPerMillionOutput: number;
  usdPerRunOther: number;
  /** Infrastructure the option needs whatever the volume: GPU servers, a private endpoint, seats. */
  usdPerMonthFixed: number;
  /** What the fixed cost pays for; empty when there is none. */
  infraNote: string;
  priceNote: string;
}

/** A law, standard or policy that likely applies, with what to do about it. Not legal advice. */
export interface ComplianceItem {
  name: string;
  applies: string;
  action: string;
  /** Sub-step indexes it touches. */
  steps: number[];
  lever: LeverId;
}

/** A step's top options (up to three), with the one Nex recommends. */
export interface StackItem {
  /** Index of the sub-step this covers. */
  index: number;
  options: StackOption[];
  recommended: number;
  /** What a team putting AI everywhere would use here: the report's comparison point. */
  hasty: StackOption;
}

/** One row of the report's comparison. */
export interface ReportDimension {
  name: string;
  nex: string;
  hasty: string;
  better: "nex" | "hasty" | "same";
}

export type Verdict = "pilot" | "safeguards" | "rethink" | "no-ai";

/** Step 6: the decision report, in words. Every figure on it is computed by the app. */
export interface ReportResult {
  verdict: Verdict;
  headline: string;
  subline: string;
  /** The single biggest thing to get right. */
  caution: string;
  /** What Nex says to the manager. */
  nexLine: string;
  /** Per planned step, by sub-step index: what happens, and who reviews it (empty when nobody needs to). */
  steps: { index: number; what: string; review: string }[];
  dimensions: ReportDimension[];
  bottomLine: string;
  risks: { title: string; risk: string; action: string; consider: string }[];
  /** A proposed first 30 days, in three stages. */
  plan: { when: string; goal: string; tasks: string[] }[];
  assumptions: string[];
}

/** Step 5's result. Costs are inputs; the app computes the totals (lib/flow/cost.ts). */
export interface StackResult {
  items: StackItem[];
  glue: { pattern: string; tools: string; why: string };
  fixedCosts: { item: string; usdPerMonth: number; why: string }[];
  compliance: ComplianceItem[];
  summary: string;
  sources: Source[];
}

const idea = z.string().trim().min(IDEA_MIN).max(IDEA_MAX);
const title = z.string().trim().max(80);
const step = z.object({ name: z.string().trim().min(1).max(STEP_NAME_MAX), detail: z.string().trim().max(160) });
const facts = z
  .array(
    z.object({
      lever: z.enum(LEVER_IDS),
      topic: z.string().max(60),
      question: z.string().max(200),
      answer: z.string().max(120),
      amount: z.number().nullable(),
      unit: z.string().max(40),
    })
  )
  .max(MAX_QUESTIONS);
const ratings = z
  .array(
    z.object({
      lever: z.enum(LEVER_IDS),
      weight: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      from: z.enum(["answers", "inferred"]),
      note: z.string().max(160),
    })
  )
  .max(LEVER_IDS.length)
  .default([]);

export const NexRequestSchema = z.discriminatedUnion("stage", [
  z.object({ stage: z.literal("split"), idea }),
  z.object({ stage: z.literal("ask"), idea, title, steps: z.array(step).min(1).max(MAX_STEPS) }),
  z.object({ stage: z.literal("plan"), idea, title, steps: z.array(step).min(1).max(MAX_STEPS), facts }),
  z.object({
    stage: z.literal("stack"),
    idea,
    title,
    steps: z.array(step.extend({ level: z.enum(LEVEL_IDS), personChecks: z.boolean() })).min(1).max(MAX_STEPS),
    facts,
    /** The planner's factor ratings, so the stack honours what Nex inferred as well as what was asked. */
    factors: ratings,
  }),
  z.object({
    stage: z.literal("report"),
    idea,
    title,
    /** Each step as planned, with the costs the page computed for both approaches. */
    steps: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(STEP_NAME_MAX),
          level: z.enum(LEVEL_IDS),
          tool: z.string().max(120),
          runsOn: z.string().max(120),
          personChecks: z.boolean(),
          monthly: z.number(),
          hastyTool: z.string().max(120),
          hastyMonthly: z.number(),
        })
      )
      .min(1)
      .max(MAX_STEPS),
    totals: z.object({ nex: z.number(), hasty: z.number(), budget: z.string().max(120) }),
    compliance: z.array(z.string().max(200)).max(5).default([]),
    facts,
  }),
  z.object({
    stage: z.literal("chat"),
    idea,
    title,
    /** Which step the card is on: the plan can change a level, the stack a tool. */
    mode: z.enum(["plan", "stack"]),
    /** The card being discussed, written by the page from the plan. */
    context: z.string().trim().min(1).max(CHAT_CONTEXT_MAX),
    messages: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(CHAT_MESSAGE_MAX) }))
      .min(1)
      .max(CHAT_TURNS_MAX)
      .refine((m) => m[0].role === "user" && m.at(-1)!.role === "user", "The conversation must start and end with the user."),
  }),
]);
export type NexRequest = z.infer<typeof NexRequestSchema>;
export type Stage = NexRequest["stage"];

export type StageResult = SplitResult | AskResult | PlanResult | StackResult | ChatResult | ReportResult;

/** What the /api/nex stream sends, one JSON object per line. */
export type NexEvent =
  | { type: "search"; query: string }
  /** Reply text as it streams (Ask Nex). */
  | { type: "delta"; text: string }
  /** Something landed while the agent was still writing: a sub-step name, a question, a level, a model. */
  | { type: "item"; index: number; label: string }
  | { type: "done"; result: StageResult; model: string }
  | { type: "error"; code: "invalid" | "rate_limited" | "not_configured" | "off_topic" | "failed" | "refused"; message: string };
