import { z } from "zod";
import { QUESTION_IDS, type Answers } from "@/lib/flow/questions";
import { LEVEL_IDS, type Level } from "@/lib/levels";

export const IDEA_MIN = 12;
export const IDEA_MAX = 400;
export const STEP_NAME_MAX = 80;
export const MAX_STEPS = 8;

/** Step 2's result: the sub-steps Nex suggests, and its guesses for some of the questions. */
export interface SplitResult {
  title: string;
  steps: { name: string; detail: string; core: boolean }[];
  guesses: Answers;
}

export interface Source {
  title: string;
  url: string;
}

/** Step 4's result, one entry per chosen sub-step in the same order. */
export interface PlanResult {
  steps: { level: Level; why: string; personChecks: boolean }[];
  summary: string;
  sources: Source[];
}

export interface StackItem {
  /** Index of the sub-step this covers. */
  index: number;
  model: string;
  kind: string;
  when: string;
  hosting: string;
  why: string;
  runsPerMonth: number;
  inputTokens: number;
  outputTokens: number;
  usdPerMillionInput: number;
  usdPerMillionOutput: number;
  usdPerRunOther: number;
  priceNote: string;
}

/** Step 5's result. Costs are inputs; the app computes the totals (lib/flow/cost.ts). */
export interface StackResult {
  items: StackItem[];
  glue: { pattern: string; tools: string; why: string };
  fixedCosts: { item: string; usdPerMonth: number; why: string }[];
  summary: string;
  sources: Source[];
}

const idea = z.string().trim().min(IDEA_MIN).max(IDEA_MAX);
const title = z.string().trim().max(80);
const answers = z.partialRecord(z.enum(QUESTION_IDS), z.string().max(20));
const step = z.object({ name: z.string().trim().min(1).max(STEP_NAME_MAX), detail: z.string().trim().max(160) });

export const NexRequestSchema = z.discriminatedUnion("stage", [
  z.object({ stage: z.literal("split"), idea }),
  z.object({ stage: z.literal("plan"), idea, title, steps: z.array(step).min(1).max(MAX_STEPS), answers }),
  z.object({
    stage: z.literal("stack"),
    idea,
    title,
    steps: z.array(step.extend({ level: z.enum(LEVEL_IDS), personChecks: z.boolean() })).min(1).max(MAX_STEPS),
    answers,
  }),
]);
export type NexRequest = z.infer<typeof NexRequestSchema>;
export type Stage = NexRequest["stage"];

export type ResultFor<S extends Stage> = S extends "split" ? SplitResult : S extends "plan" ? PlanResult : StackResult;

/** What the /api/nex stream sends, one JSON object per line. */
export type NexEvent =
  | { type: "search"; query: string }
  /** Something landed while the agent was still writing: a sub-step name, a level, a model. */
  | { type: "item"; index: number; label: string }
  | { type: "done"; result: SplitResult | PlanResult | StackResult; model: string }
  | { type: "error"; code: "invalid" | "rate_limited" | "not_configured" | "off_topic" | "failed" | "refused"; message: string };
