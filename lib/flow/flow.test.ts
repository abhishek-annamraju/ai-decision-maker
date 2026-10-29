import { describe, expect, it } from "vitest";
import { FIXTURE_QUESTIONS, FIXTURE_SPLIT } from "@/lib/agents/fixture";
import { budgetFit, chosenOption, exactUsd, hastyCost, optionMonthly, stackCost, usd } from "@/lib/flow/cost";
import { NOT_SURE, allAnswered, budgetCapOf, factLines, factsFrom, firstUnanswered, mistakesAreSerious, volumeOf } from "@/lib/flow/questions";
import type { StackItem, StackOption } from "@/lib/flow/schema";
import { levelOf, newSession, withAnswer, withLevel, withNewTool, withSubSteps, withToolPick, type Session } from "@/lib/flow/store";
import { planMarkdown } from "@/lib/flow/summary";
import { cleanRatings, factorTiles, groupTiles } from "@/lib/flow/factors";
import { squarify } from "@/lib/flow/treemap";

const option = (over: Partial<StackOption> = {}): StackOption => ({
  model: "m",
  kind: "k",
  when: "w",
  hosting: "h",
  deployment: "api",
  build: "ready",
  why: "y",
  runsPerMonth: 10_000,
  inputTokens: 2_000,
  outputTokens: 500,
  usdPerMillionInput: 1,
  usdPerMillionOutput: 5,
  usdPerRunOther: 0,
  usdPerMonthFixed: 0,
  infraNote: "",
  priceNote: "p",
  ...over,
});

describe("cost", () => {
  it("computes an option's monthly cost from runs, tokens and prices", () => {
    // 10,000 × (2,000 × $1 + 500 × $5) / 1M = $45
    expect(optionMonthly(option())).toBeCloseTo(45);
    expect(optionMonthly(option({ inputTokens: 0, outputTokens: 0, usdPerRunOther: 0.01 }))).toBeCloseTo(100);
  });

  it("adds the infrastructure a self-hosted or private deployment needs, whatever the volume", () => {
    // $45 of tokens plus a $2,900 private endpoint; a GPU server with no per-run price is just the server.
    expect(optionMonthly(option({ deployment: "private", usdPerMonthFixed: 2900 }))).toBeCloseTo(2945);
    expect(optionMonthly(option({ deployment: "self-hosted", inputTokens: 0, outputTokens: 0, usdPerMonthFixed: 390 }))).toBe(390);
    expect(optionMonthly(option({ runsPerMonth: 0, usdPerMonthFixed: 390 }))).toBe(390);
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
    expect(factLines(facts)[0]).toBe("Bids a month (Volume & cost at scale): How many RFPs and security questionnaires do you answer a month? 10 to 50");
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
    const planned: Session = { ...s0, plan: { steps: [], factors: [], summary: "", answersSummary: "", sources: [] }, stack: { items: [], glue: { pattern: "", tools: "", why: "" }, fixedCosts: [], compliance: [], summary: "", sources: [] } };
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
      plan: { steps: [step], factors: [], summary: "", answersSummary: "", sources: [] },
      stack: { items: [item], glue: { pattern: "", tools: "", why: "" }, fixedCosts: [], compliance: [], summary: "", sources: [] },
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
    expect(md).toContain("- Bids a month (Volume & cost at scale): How many RFPs and security questionnaires do you answer a month? 10 to 50");
  });
});

describe("decision factors", () => {
  it("sizes each factor by Nex's rating plus the steps it settled", () => {
    const step = (factors: { label: string; from: "answers" | "task"; lever: "data" | "scale" | "other" }[]) => ({ factors });
    const tiles = factorTiles({
      steps: [step([{ label: "Confidential data", from: "answers", lever: "data" }, { label: "Free text", from: "task", lever: "other" }]), step([{ label: "Confidential data", from: "answers", lever: "data" }, { label: "Low volume", from: "answers", lever: "scale" }])] as never,
      factors: [
        { lever: "data", weight: 3, from: "answers", note: "Stays in your cloud." },
        { lever: "churn", weight: 1, from: "inferred", note: "Little effect." },
      ],
    });
    expect(tiles.map((t) => [t.lever, t.value])).toEqual([
      ["data", 8],
      ["other", 5],
      ["scale", 3],
      ["churn", 2],
    ]);
    expect(tiles[0].steps).toEqual([0, 1]);
    // A factor a step cited without a rating still shows, as a light one.
    expect(tiles.find((t) => t.lever === "scale")).toMatchObject({ weight: 1, from: "answers" });
    expect(groupTiles(tiles).map((g) => g.group)).toEqual(["data", "work", "cost", "tech"]);
  });

  it("only says “from your answers” for factors the user answered", () => {
    const facts = factsFrom(FIXTURE_QUESTIONS.questions, FIXTURE_QUESTIONS.questions.map((q) => q.suggested));
    const ratings = cleanRatings(
      [
        { lever: "fairness", weight: 2, from: "answers", note: "n" },
        { lever: "data", weight: 0, from: "inferred", note: "n" },
      ],
      facts
    );
    expect(ratings).toEqual([
      { lever: "fairness", weight: 2, from: "inferred", note: "n" },
      { lever: "data", weight: 1, from: "answers", note: "n" },
    ]);
  });
});

describe("treemap", () => {
  const area = (r: { w: number; h: number }) => r.w * r.h;

  it("gives each value an area in proportion, filling the box without overlaps", () => {
    const values = [6, 6, 4, 3, 2, 2, 1];
    const rects = squarify(values, { x: 0, y: 0, w: 6, h: 4 });
    const total = values.reduce((a, b) => a + b, 0);
    rects.forEach((r, i) => expect(area(r)).toBeCloseTo((values[i] / total) * 24));
    expect(rects.reduce((t, r) => t + area(r), 0)).toBeCloseTo(24);
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(-1e-9);
      expect(r.y).toBeGreaterThanOrEqual(-1e-9);
      expect(r.x + r.w).toBeLessThanOrEqual(6 + 1e-9);
      expect(r.y + r.h).toBeLessThanOrEqual(4 + 1e-9);
    }
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const overlap = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        expect(overlap).toBeLessThan(1e-9);
      }
  });

  it("keeps tiles close to square", () => {
    const rects = squarify([5, 5, 5, 5], { x: 0, y: 0, w: 2, h: 2 });
    for (const r of rects) expect(Math.max(r.w / r.h, r.h / r.w)).toBeCloseTo(1);
  });

  it("returns empty rects for nothing to show", () => {
    expect(squarify([0, 0], { x: 0, y: 0, w: 1, h: 1 }).every((r) => area(r) === 0)).toBe(true);
  });
});
