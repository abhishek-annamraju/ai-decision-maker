import type { StackItem, StackOption, StackResult } from "@/lib/flow/schema";

const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** The part of an option's cost that grows with use: runs × (token cost + any per-run service price). */
export function usageMonthly(option: StackOption): number {
  const perRun =
    (safe(option.inputTokens) * safe(option.usdPerMillionInput) + safe(option.outputTokens) * safe(option.usdPerMillionOutput)) / 1_000_000 +
    safe(option.usdPerRunOther);
  return safe(option.runsPerMonth) * perRun;
}

/**
 * One option's monthly running cost: usage plus the infrastructure it needs whatever the volume (GPU
 * servers, a private endpoint, seats). The agent supplies the inputs; the arithmetic always happens
 * here, so the total on screen is never a model's guess.
 */
export const optionMonthly = (option: StackOption): number => usageMonthly(option) + safe(option.usdPerMonthFixed);

/** Which option of a step is in use: the user's pick, else Nex's recommendation. */
export function chosenIndex(item: StackItem, pick?: number): number {
  const i = pick ?? item.recommended;
  return i >= 0 && i < item.options.length ? i : 0;
}

export const chosenOption = (item: StackItem, pick?: number): StackOption => item.options[chosenIndex(item, pick)];

export interface StackCost {
  /** Per stack item (its chosen option), same order. */
  items: number[];
  fixed: number;
  total: number;
}

export function stackCost(stack: Pick<StackResult, "items" | "fixedCosts">, picks: Record<number, number> = {}): StackCost {
  const items = stack.items.map((it) => optionMonthly(chosenOption(it, picks[it.index])));
  const fixed = stack.fixedCosts.reduce((t, f) => t + safe(f.usdPerMonth), 0);
  return { items, fixed, total: items.reduce((t, n) => t + n, 0) + fixed };
}

/**
 * The same steps built the hasty way, with AI everywhere: each step's "hasty" option, plus the same
 * fixed costs, so the comparison is only about the choices that differ.
 */
export function hastyCost(stack: Pick<StackResult, "items" | "fixedCosts">): StackCost {
  const items = stack.items.map((it) => optionMonthly(it.hasty));
  const fixed = stack.fixedCosts.reduce((t, f) => t + safe(f.usdPerMonth), 0);
  return { items, fixed, total: items.reduce((t, n) => t + n, 0) + fixed };
}

/**
 * Dollars for display: whole dollars from $10, cents below, and "< $0.01" for amounts under a cent,
 * so a real but tiny cost never reads as zero.
 */
export function usd(n: number): string {
  if (n > 0 && n < 0.01) return "< $0.01";
  if (n > 0 && n < 10) return `$${n.toFixed(2)}`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** Dollars with enough precision to show the working, e.g. "$0.003". */
export function exactUsd(n: number): string {
  if (n > 0 && n < 0.01) return `$${Number(n.toPrecision(2))}`;
  return usd(n);
}

/** How the total sits against the budget's ceiling. null when the user gave no ceiling. */
export function budgetFit(total: number, cap: number | null): { fits: boolean; share: number } | null {
  if (cap === null) return null;
  return { fits: total <= cap, share: total / cap };
}
