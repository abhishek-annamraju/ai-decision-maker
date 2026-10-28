import { describe, expect, it } from "vitest";
import { FIXTURE_SPLIT } from "@/lib/agents/fixture";
import { budgetFit, itemMonthly, stackCost, usd } from "@/lib/flow/cost";
import { allAnswered, answerLines, budgetCap, monthlyRuns, pruneAnswers, visibleQuestions } from "@/lib/flow/questions";
import type { StackItem } from "@/lib/flow/schema";
import { newSession, withAnswer, withSubSteps } from "@/lib/flow/store";
import { planMarkdown } from "@/lib/flow/summary";

const item = (over: Partial<StackItem> = {}): StackItem => ({
  index: 0,
  model: "m",
  kind: "k",
  when: "w",
  hosting: "h",
  why: "y",
  runsPerMonth: 10_000,
  inputTokens: 2_000,
  outputTokens: 500,
  usdPerMillionInput: 1,
  usdPerMillionOutput: 5,
  usdPerRunOther: 0,
  priceNote: "p",
  ...over,
});

describe("cost", () => {
  it("computes a step's monthly cost from runs, tokens and prices", () => {
    // 10,000 × (2,000 × $1 + 500 × $5) / 1M = $45
    expect(itemMonthly(item())).toBeCloseTo(45);
    expect(itemMonthly(item({ inputTokens: 0, outputTokens: 0, usdPerRunOther: 0.01 }))).toBeCloseTo(100);
  });

  it("ignores negative or missing numbers instead of producing nonsense", () => {
    expect(itemMonthly(item({ runsPerMonth: -5 }))).toBe(0);
    expect(itemMonthly(item({ usdPerMillionInput: Number.NaN, outputTokens: 0 }))).toBe(0);
  });

  it("adds fixed costs and compares the total to the budget", () => {
    const cost = stackCost({ items: [item()], fixedCosts: [{ item: "db", usdPerMonth: 55, why: "" }] });
    expect(cost.total).toBeCloseTo(100);
    expect(budgetFit(cost.total, 500)).toEqual({ fits: true, share: cost.total / 500 });
    expect(budgetFit(cost.total, 50)?.fits).toBe(false);
    expect(budgetFit(cost.total, null)).toBeNull();
  });

  it("shows cents for small amounts", () => {
    expect(usd(0.9)).toBe("$0.90");
    expect(usd(1234.4)).toBe("$1,234");
  });
});

describe("questions", () => {
  it("asks about data location only for personal or regulated data", () => {
    expect(visibleQuestions({ data: "internal" }).map((q) => q.id)).not.toContain("residency");
    expect(visibleQuestions({ data: "personal" }).map((q) => q.id)).toContain("residency");
    expect(pruneAnswers({ data: "public", residency: "region" })).toEqual({ data: "public" });
  });

  it("turns ranges into numbers for the cost estimate", () => {
    expect(monthlyRuns({ volume: "10k-100k" })).toBe(50_000);
    expect(monthlyRuns({ volume: "unsure" })).toBe(5_000);
    expect(budgetCap({ budget: "500-2k" })).toBe(2_000);
    expect(budgetCap({ budget: "gt10k" })).toBeNull();
  });

  it("knows when everything is answered and says it in plain lines", () => {
    const answers = { volume: "lt1k", budget: "unsure", data: "internal", mistakes: "minor", speed: "seconds", cloud: "aws", providers: "any" };
    expect(allAnswered(answers)).toBe(false);
    expect(allAnswered({ ...answers, team: "devs" })).toBe(true);
    expect(answerLines({ cloud: "azure" })).toEqual(["Hosting: Microsoft Azure"]);
  });
});

describe("session", () => {
  const s0 = newSession({ title: FIXTURE_SPLIT.title, steps: FIXTURE_SPLIT.steps, guesses: { data: "internal" } }, "m");

  it("starts with the core sub-steps chosen and Nex's guesses filled in", () => {
    expect(s0.subSteps.filter((s) => s.chosen)).toHaveLength(FIXTURE_SPLIT.steps.filter((s) => s.core).length);
    expect(s0.answers).toEqual({ data: "internal" });
  });

  it("clears the plan and stack when the steps or answers change", () => {
    const planned = { ...s0, plan: { steps: [], summary: "", sources: [] }, stack: { items: [], glue: { pattern: "", tools: "", why: "" }, fixedCosts: [], summary: "", sources: [] } };
    expect(withSubSteps(planned, planned.subSteps).plan).toBeNull();
    expect(withAnswer(planned, "data", "public").stack).toBeNull();
    // Re-choosing the same answer changes nothing.
    expect(withAnswer(planned, "data", "internal")).toBe(planned);
  });

  it("copies the plan as Markdown", () => {
    const md = planMarkdown("Answer RFPs faster", { ...s0, answers: { cloud: "aws" } });
    expect(md).toContain(`# ${FIXTURE_SPLIT.title}`);
    expect(md).toContain("- Hosting: AWS");
  });
});
