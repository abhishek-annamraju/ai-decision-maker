import { costPer1000 } from "@/lib/catalog";
import type { TierId } from "@/lib/types";

/**
 * The home-page warm-up: three short think-first exercises that teach the ladder before a mission.
 * Answers are graded with the same fit rules as mission steps.
 */

export interface RungTask {
  id: string;
  task: string;
  detail: string;
  ideal: TierId;
  acceptable?: TierId[];
  why: string;
}

export const RUNG_TASKS: RungTask[] = [
  {
    id: "invoice",
    task: "Check an invoice total matches its purchase order",
    detail: "Finance does this 2,000 times a month.",
    ideal: "none",
    acceptable: ["automation"],
    why: "It’s arithmetic against a record. A rule gives the same answer every time, for free. Scheduling the check is a fine automation.",
  },
  {
    id: "tickets",
    task: "Sort 10,000 support tickets a month by topic",
    detail: "Each ticket needs one of 12 labels.",
    ideal: "ml",
    acceptable: ["llm"],
    why: "Labelling at volume is a classic classifier job: cheap per ticket and easy to measure. An LLM works too, at about ten times the cost per ticket.",
  },
  {
    id: "reply",
    task: "Draft a first reply to a customer complaint",
    detail: "An agent reviews and sends it.",
    ideal: "llm",
    why: "Writing in context is a language task. The draft saves time, and a person still decides what goes out.",
  },
];

/** Volumes on the cost explorer's slider (tasks per month). */
export const VOLUMES = [1_000, 10_000, 100_000, 1_000_000] as const;

export function monthlyCostAt(tier: TierId, volume: number): number {
  return (costPer1000(tier) * volume) / 1000;
}

/** How many times more an agent costs than an automation workflow, per task. */
export function agentVsAutomation(): number {
  return Math.round(costPer1000("agent") / costPer1000("automation"));
}

/** The prediction choices: two plausible guesses plus the computed answer, in ascending order. */
export function costGuesses(): number[] {
  const answer = agentVsAutomation();
  return [...new Set([2, 10, answer])].sort((a, b) => a - b);
}
