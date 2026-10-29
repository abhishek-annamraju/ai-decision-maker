import { z } from "zod";
import { LEVER_IDS, type Question } from "@/lib/flow/questions";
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

/** Step 2's result: the sub-steps Nex suggests. */
export interface SplitResult {
  title: string;
  steps: { name: string; detail: string; core: boolean; icon: StepIcon }[];
}

/** Step 3's questions, written for the idea, each with Nex's pick. */
export interface AskResult {
  questions: Question[];
}

/** An "Ask Nex" reply. */
export interface ChatResult {
  reply: string;
}

export interface Source {
  title: string;
  url: string;
}

/** Step 4's result, one entry per chosen sub-step in the same order. */
export interface PlanResult {
  steps: { level: Level; why: string; personChecks: boolean; tag: string; example: string; icon: StepIcon }[];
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
  }),
  z.object({
    stage: z.literal("chat"),
    idea,
    title,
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

export type StageResult = SplitResult | AskResult | PlanResult | StackResult | ChatResult;

/** What the /api/nex stream sends, one JSON object per line. */
export type NexEvent =
  | { type: "search"; query: string }
  /** Reply text as it streams (Ask Nex). */
  | { type: "delta"; text: string }
  /** Something landed while the agent was still writing: a sub-step name, a question, a level, a model. */
  | { type: "item"; index: number; label: string }
  | { type: "done"; result: StageResult; model: string }
  | { type: "error"; code: "invalid" | "rate_limited" | "not_configured" | "off_topic" | "failed" | "refused"; message: string };
