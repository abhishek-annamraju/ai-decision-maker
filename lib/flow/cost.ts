import type { StackItem, StackResult } from "@/lib/flow/schema";

const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/**
 * One step's monthly running cost: runs × (token cost + any per-run service price). The agent supplies
 * the inputs; the arithmetic always happens here, so the total on screen is never a model's guess.
 */
export function itemMonthly(item: StackItem): number {
  const perRun =
    (safe(item.inputTokens) * safe(item.usdPerMillionInput) + safe(item.outputTokens) * safe(item.usdPerMillionOutput)) / 1_000_000 +
    safe(item.usdPerRunOther);
  return safe(item.runsPerMonth) * perRun;
}

export interface StackCost {
  /** Per stack item, same order. */
  items: number[];
  fixed: number;
  total: number;
}

export function stackCost(stack: Pick<StackResult, "items" | "fixedCosts">): StackCost {
  const items = stack.items.map(itemMonthly);
  const fixed = stack.fixedCosts.reduce((t, f) => t + safe(f.usdPerMonth), 0);
  return { items, fixed, total: items.reduce((t, n) => t + n, 0) + fixed };
}

/** Dollars for display: cents below $10 so tiny costs don't read as zero, whole dollars above. */
export function usd(n: number): string {
  if (n > 0 && n < 10) return `$${n.toFixed(2)}`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** How the total sits against the budget's ceiling. null when the user gave no ceiling. */
export function budgetFit(total: number, cap: number | null): { fits: boolean; share: number } | null {
  if (cap === null) return null;
  return { fits: total <= cap, share: total / cap };
}
