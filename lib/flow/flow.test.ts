import { describe, expect, it } from "vitest";
import { FIXTURE_QUESTIONS, FIXTURE_SPLIT } from "@/lib/agents/fixture";
import { budgetFit, itemMonthly, stackCost, usd } from "@/lib/flow/cost";
import { NOT_SURE, allAnswered, budgetCapOf, factLines, factsFrom, firstUnanswered, mistakesAreSerious, volumeOf } from "@/lib/flow/questions";
import type { StackItem } from "@/lib/flow/schema";
import { newSession, withAnswer, withSubSteps, type Session } from "@/lib/flow/store";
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

describe("questions and answers", () => {
  const qs = FIXTURE_QUESTIONS.questions;
  const picks = qs.map((q) => q.suggested);

  it("turns answers into facts the agents and the cost maths can use", () => {
    const facts = factsFrom(qs, picks);
    expect(volumeOf(facts)).toEqual({ amount: 30, unit: "questionnaires" });
    expect(budgetCapOf(facts)).toBe(2_000);
    expect(mistakesAreSerious(facts)).toBe(false);
    expect(factLines(facts)[0]).toBe("Bids a month (Scale): How many RFPs and security questionnaires do you answer a month? 10 to 50");
  });

  it("treats “Not sure” and open-ended ranges as no number", () => {
    const answers = qs.map((q) => (q.lever === "scale" ? [NOT_SURE] : q.lever === "budget" ? [3] : q.suggested));
    const facts = factsFrom(qs, answers);
    expect(volumeOf(facts)).toBeNull();
    expect(budgetCapOf(facts)).toBeNull();
    expect(facts.find((f) => f.lever === "scale")?.answer).toBe("Not sure");
  });

  it("joins several answers to a multi-choice question, with no number", () => {
    const hosting = qs.findIndex((q) => q.lever === "hosting");
    const answers = qs.map((q, i) => (i === hosting ? [0, 1] : q.suggested));
    const fact = factsFrom(qs, answers).find((f) => f.lever === "hosting");
    expect(fact).toMatchObject({ answer: "AWS, Microsoft Azure", amount: null });
  });

  it("knows which question still needs an answer", () => {
    const partial = [[1], null, [1]];
    expect(allAnswered(qs, partial)).toBe(false);
    expect(firstUnanswered(qs, partial)).toBe(1);
    expect(allAnswered(qs, picks)).toBe(true);
    expect(firstUnanswered(qs, picks)).toBe(-1);
  });
});

describe("session", () => {
  const s0 = { ...newSession({ title: FIXTURE_SPLIT.title, steps: FIXTURE_SPLIT.steps }, "m"), questions: FIXTURE_QUESTIONS.questions, answers: [[1]] };

  it("starts with the core sub-steps chosen", () => {
    expect(s0.subSteps.filter((s) => s.chosen)).toHaveLength(FIXTURE_SPLIT.steps.filter((s) => s.core).length);
  });

  it("clears the plan and stack when the steps or answers change", () => {
    const planned: Session = { ...s0, plan: { steps: [], summary: "", sources: [] }, stack: { items: [], glue: { pattern: "", tools: "", why: "" }, fixedCosts: [], summary: "", sources: [] } };
    expect(withSubSteps(planned, planned.subSteps).plan).toBeNull();
    expect(withAnswer(planned, 0, [2]).stack).toBeNull();
    // Re-choosing the same answer changes nothing, and the questions survive a change of sub-steps.
    expect(withAnswer(planned, 0, [1])).toBe(planned);
    expect(withSubSteps(planned, planned.subSteps).questions).toBe(FIXTURE_QUESTIONS.questions);
  });

  it("copies the plan as Markdown", () => {
    const md = planMarkdown("Answer RFPs faster", s0);
    expect(md).toContain(`# ${FIXTURE_SPLIT.title}`);
    expect(md).toContain("- Bids a month (Scale): How many RFPs and security questionnaires do you answer a month? 10 to 50");
  });
});
