import { describe, expect, it } from "vitest";
import { FIXTURE_QUESTIONS, FIXTURE_SPLIT } from "@/lib/agents/fixture";
import { budgetFit, chosenOption, exactUsd, hastyCost, optionMonthly, stackCost, usd } from "@/lib/flow/cost";
import { NOT_SURE, allAnswered, budgetCapOf, factLines, factsFrom, firstUnanswered, mistakesAreSerious, volumeOf } from "@/lib/flow/questions";
import type { StackItem, StackOption } from "@/lib/flow/schema";
import { levelOf, newSession, withAnswer, withLevel, withNewTool, withSubSteps, withToolPick, type Session } from "@/lib/flow/store";
import { planMarkdown } from "@/lib/flow/summary";

const option = (over: Partial<StackOption> = {}): StackOption => ({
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
  it("computes an option's monthly cost from runs, tokens and prices", () => {
    // 10,000 × (2,000 × $1 + 500 × $5) / 1M = $45
    expect(optionMonthly(option())).toBeCloseTo(45);
    expect(optionMonthly(option({ inputTokens: 0, outputTokens: 0, usdPerRunOther: 0.01 }))).toBeCloseTo(100);
  });

  it("ignores negative or missing numbers instead of producing nonsense", () => {
    expect(optionMonthly(option({ runsPerMonth: -5 }))).toBe(0);
    expect(optionMonthly(option({ usdPerMillionInput: Number.NaN, outputTokens: 0 }))).toBe(0);
  });

  it("costs each step's chosen option, Nex's recommendation unless the user picked another", () => {
    const item: StackItem = {
      index: 0,
      options: [option(), option({ usdPerMillionOutput: 0, usdPerMillionInput: 0 })],
      recommended: 0,
      hasty: option({ usdPerMillionInput: 10, usdPerMillionOutput: 30 }),
    };
    const fixed = [{ item: "db", usdPerMonth: 55, why: "" }];
    expect(stackCost({ items: [item], fixedCosts: fixed }).total).toBeCloseTo(100);
    expect(stackCost({ items: [item], fixedCosts: fixed }, { 0: 1 }).total).toBeCloseTo(55);
    // AI everywhere: 10,000 × (2,000 × $10 + 500 × $30) / 1M = $350, plus the same fixed $55.
    expect(hastyCost({ items: [item], fixedCosts: fixed }).total).toBeCloseTo(405);
    expect(chosenOption(item, 9)).toBe(item.options[0]);
    expect(budgetFit(100, 500)).toEqual({ fits: true, share: 0.2 });
    expect(budgetFit(100, 50)?.fits).toBe(false);
    expect(budgetFit(100, null)).toBeNull();
  });

  it("never shows a real but tiny cost as zero", () => {
    // 150 runs × 1,000 tokens × $0.02 per million = $0.003
    const tiny = optionMonthly(option({ runsPerMonth: 150, inputTokens: 1000, outputTokens: 0, usdPerMillionInput: 0.02 }));
    expect(usd(tiny)).toBe("< $0.01");
    expect(exactUsd(tiny)).toBe("$0.003");
    expect(usd(0)).toBe("$0");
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
  const s0 = { ...newSession({ title: FIXTURE_SPLIT.title, about: FIXTURE_SPLIT.about, steps: FIXTURE_SPLIT.steps }, "m"), questions: FIXTURE_QUESTIONS.questions, answers: [[1]] };

  it("starts with the core sub-steps chosen", () => {
    expect(s0.subSteps.filter((s) => s.chosen)).toHaveLength(FIXTURE_SPLIT.steps.filter((s) => s.core).length);
  });

  it("clears the plan and stack when the steps or answers change", () => {
    const planned: Session = { ...s0, plan: { steps: [], summary: "", answersSummary: "", sources: [] }, stack: { items: [], glue: { pattern: "", tools: "", why: "" }, fixedCosts: [], summary: "", sources: [] } };
    expect(withSubSteps(planned, planned.subSteps).plan).toBeNull();
    expect(withAnswer(planned, 0, [2]).stack).toBeNull();
    // Re-choosing the same answer changes nothing, and the questions survive a change of sub-steps.
    expect(withAnswer(planned, 0, [1])).toBe(planned);
    expect(withSubSteps(planned, planned.subSteps).questions).toBe(FIXTURE_QUESTIONS.questions);
  });

  it("lets the user pick another level or tool, and Nex add one from a chat", () => {
    const step = {
      level: "llm" as const,
      why: "w",
      personChecks: false,
      tag: "t",
      example: "e",
      icon: "edit" as const,
      alternatives: [{ level: "ml" as const, tradeoff: "cheaper" }],
      factors: [],
    };
    const item: StackItem = { index: 0, options: [option({ model: "Claude Haiku 4.5" })], recommended: 0, hasty: option({ model: "GPT-5" }) };
    const planned: Session = {
      ...s0,
      plan: { steps: [step], summary: "", answersSummary: "", sources: [] },
      stack: { items: [item], glue: { pattern: "", tools: "", why: "" }, fixedCosts: [], summary: "", sources: [] },
    };
    const picked = withLevel(planned, 0, "ml", "Use a search model");
    expect(levelOf(picked, 0)).toBe("ml");
    // The stack was built for the old level, so it goes; picking Nex's level again clears the pick.
    expect(picked.stack).toBeNull();
    expect(levelOf(withLevel(picked, 0, "llm"), 0)).toBe("llm");
    expect(withLevel(picked, 0, "llm").levelPicks).toEqual({});

    const added = withNewTool(planned, 0, option({ model: "GPT-5 mini" }), "Switch to GPT-5 mini");
    expect(added.stack!.items[0].options.map((o) => o.model)).toEqual(["Claude Haiku 4.5", "GPT-5 mini"]);
    expect(added.toolPicks[0]).toBe(1);
    expect(added.changes["stack:0"]).toBe("Switch to GPT-5 mini");
    expect(withToolPick(added, 0, 0).toolPicks[0]).toBe(0);
  });

  it("copies the plan as Markdown", () => {
    const md = planMarkdown("Answer RFPs faster", s0);
    expect(md).toContain(`# ${FIXTURE_SPLIT.title}`);
    expect(md).toContain("- Bids a month (Scale): How many RFPs and security questionnaires do you answer a month? 10 to 50");
  });
});
