import { describe, expect, it } from "vitest";
import { DEMO_ANSWERS, DEMO_FACTS, DEMO_KEPT, DEMO_PLAN, DEMO_QUESTIONS, DEMO_REPORT, DEMO_STACK } from "@/lib/demo/deltek";
import { ACT, HOLD, beatsOf, findCue, locate, scene, startsOf, streamMs, titlePlan, type PlayerStep } from "@/lib/demo/player";
import { DEMO_BEATS, DEMO_SCENES, DEMO_STEPS_PLAYED } from "@/lib/demo/script";
import { budgetCapOf, isAnswered } from "@/lib/flow/questions";
import { hastyCost, optionMonthly, stackCost, usd } from "@/lib/flow/cost";
import { CHAT, CUSTOMERS, DECISIONS, INDEX, PRIVATE, PRIVATE_COST, STORY, STORY_BEATS, STORY_GROUPS, STORY_SCENES, STORY_STEPS, stateAfter } from "@/lib/demo/decisions";
import { UNIVERSAL_DEMO, UNIVERSAL_SCENES } from "@/lib/demo/universal";

describe("demo timeline", () => {
  const step: PlayerStep = { n: 1, title: "t", short: "s", icon: "idea", badge: "two words", headline: "four words in all", does: ["a", "b"] };

  it("gives every moment time to read its caption and watch the cursor act", () => {
    const short = scene("a", "click", "Click it.", "button");
    expect(short.ms).toBe(ACT + 900 + HOLD);
    const long = scene("b", "point", Array(30).fill("word").join(" "));
    expect(long.ms).toBe(streamMs(Array(30).fill("word").join(" ")) + HOLD);
    // Typing takes as long as the text needs.
    expect(scene("c", "type", "Type.", "#idea", { text: "x".repeat(100) }).ms).toBeGreaterThan(short.ms);
  });

  it("opens every step with a title card and ends with the end card", () => {
    const beats = beatsOf([step, { ...step, n: 2 }], (n) => [scene(`s${n}`, "click", "Go.")], "The end.");
    expect(beats.map((b) => b.kind)).toEqual(["title", "scene", "title", "scene", "end"]);
    expect(beats[0].ms).toBe(titlePlan(step).ms);
  });

  it("finds the moment playing at any point, so seeking lands mid-moment", () => {
    const { starts, total } = startsOf([
      { kind: "title", step: 1, ms: 1000 },
      { kind: "end", step: 1, ms: 500 },
    ]);
    expect(total).toBe(1500);
    expect(locate(starts, total, 1200)).toEqual({ i: 1, t: 200 });
    expect(locate(starts, total, -5)).toEqual({ i: 0, t: 0 });
    expect(locate(starts, total, 99_999)).toEqual({ i: 1, t: 499 });
  });

  it("finds a cue by selector and text", () => {
    const el = (text: string) => ({ textContent: text, getClientRects: () => [1] }) as unknown as HTMLElement;
    const root = { querySelectorAll: () => [el("Next"), el("Find where AI fits")] } as unknown as ParentNode;
    expect(findCue(root, "button|AI fits")?.textContent).toBe("Find where AI fits");
    expect(findCue(root, "button")?.textContent).toBe("Next");
    expect(findCue(root, "button|Missing")).toBeNull();
  });

  it("plays all six steps, about three minutes, with unique moments", () => {
    expect(DEMO_STEPS_PLAYED.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6]);
    const { total } = startsOf(DEMO_BEATS);
    expect(total).toBeGreaterThan(120_000);
    expect(total).toBeLessThan(300_000);
    expect(new Set(DEMO_SCENES.map((s) => s.id)).size).toBe(DEMO_SCENES.length);
    for (const s of DEMO_SCENES) if (s.action !== "type" || s.cue) expect(s.cue).toBeTruthy();
  });
});

describe("demo example", () => {
  it("is one consistent plan: every step planned, costed and described", () => {
    expect(DEMO_PLAN.steps).toHaveLength(DEMO_KEPT.length);
    expect(DEMO_STACK.items.map((i) => i.index)).toEqual(DEMO_KEPT.map((_, i) => i));
    expect(DEMO_REPORT.steps.map((s) => s.index)).toEqual(DEMO_KEPT.map((_, i) => i));
    for (const it of DEMO_STACK.items) expect(it.options.length).toBeLessThanOrEqual(3);
    for (const c of DEMO_STACK.compliance) for (const i of c.steps) expect(i).toBeLessThan(DEMO_KEPT.length);
  });

  it("answers every question, and marks a factor as answered only when it was", () => {
    expect(DEMO_ANSWERS.every(isAnswered)).toBe(true);
    expect(DEMO_ANSWERS).toHaveLength(DEMO_QUESTIONS.length);
    const asked = new Set(DEMO_FACTS.map((f) => f.lever));
    for (const f of DEMO_PLAN.factors) expect(f.from === "answers").toBe(asked.has(f.lever));
  });

  it("fits the budget, and AI everywhere costs far more for the same steps", () => {
    const nex = stackCost(DEMO_STACK);
    const hasty = hastyCost(DEMO_STACK);
    expect(nex.total).toBeLessThanOrEqual(budgetCapOf(DEMO_FACTS)!);
    expect(hasty.total).toBeGreaterThan(nex.total * 10);
    // The AI-everywhere picks vary by step, as a real team's would.
    expect(new Set(DEMO_STACK.items.map((i) => i.hasty.model)).size).toBe(DEMO_STACK.items.length);
  });
});

describe("universal example (/demo)", () => {
  const ex = UNIVERSAL_DEMO;

  it("plays all six steps, about three minutes, with unique moments", () => {
    expect(ex.stepsPlayed.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6]);
    const { total } = startsOf(ex.beats);
    expect(total).toBeGreaterThan(120_000);
    expect(total).toBeLessThan(300_000);
    expect(new Set(UNIVERSAL_SCENES.map((s) => s.id)).size).toBe(UNIVERSAL_SCENES.length);
    for (const s of UNIVERSAL_SCENES) if (s.action !== "type" || s.cue) expect(s.cue).toBeTruthy();
    for (const id of Object.keys(ex.questionAt)) expect(UNIVERSAL_SCENES.some((s) => s.id === id)).toBe(true);
    for (const i of Object.values(ex.questionAt)) expect(i).toBeLessThan(ex.questions.length);
  });

  it("is one consistent plan: every step planned, costed and described", () => {
    expect(ex.plan.steps).toHaveLength(ex.kept.length);
    expect(ex.stack.items.map((i) => i.index)).toEqual(ex.kept.map((_, i) => i));
    expect(ex.report.steps.map((s) => s.index)).toEqual(ex.kept.map((_, i) => i));
    for (const it of ex.stack.items) expect(it.options.length).toBeLessThanOrEqual(3);
    for (const c of ex.stack.compliance) for (const i of c.steps) expect(i).toBeLessThan(ex.kept.length);
  });

  it("answers every question, and marks a factor as answered only when it was", () => {
    expect(ex.answers.every(isAnswered)).toBe(true);
    expect(ex.answers).toHaveLength(ex.questions.length);
    const asked = new Set(ex.facts.map((f) => f.lever));
    for (const f of ex.plan.factors) expect(f.from === "answers").toBe(asked.has(f.lever));
  });

  it("fits the budget, and AI everywhere costs far more for the same steps", () => {
    const nex = stackCost(ex.stack);
    const hasty = hastyCost(ex.stack);
    expect(nex.total).toBeLessThanOrEqual(budgetCapOf(ex.facts)!);
    expect(hasty.total).toBeGreaterThan(nex.total * 3);
  });

  it("names no real customer: the company is fictional and says so", () => {
    expect(ex.endNote).toMatch(/fictional/);
    expect(JSON.stringify(ex)).not.toMatch(/Deltek|Harbor & Pine/);
  });
});

describe("how Nex decides (/dummy)", () => {
  it("starts with the work itself and brings in each factor area once", () => {
    expect(STORY.map((s) => s.group)).toEqual(STORY_GROUPS);
    expect(STORY_GROUPS[0]).toBe("work");
    expect(STORY_STEPS).toHaveLength(STORY.length + 1);
  });

  it("plays as one continuous picture: only scenes, no title or end cards", () => {
    expect(STORY_BEATS.every((b) => b.kind === "scene")).toBe(true);
    expect(STORY_BEATS).toHaveLength(STORY_SCENES.length);
    const last = STORY_BEATS.at(-1);
    expect(last?.kind === "scene" && last.scene.id).toBe("final");
  });

  it("evolves the decisions step by step until all seven are settled", () => {
    expect(Object.keys(stateAfter(0))).toHaveLength(0);
    expect(Object.keys(stateAfter(1))).toEqual(["ai"]);
    const final = stateAfter(STORY.length);
    expect(Object.keys(final).sort()).toEqual([...DECISIONS].sort());
    // The model is refined twice: first its size, then the named model, remembering what it was.
    expect(final.model?.by).toEqual(["cost", "tech"]);
    expect(final.model?.was).toBe("A small language model");
  });

  it("quotes costs the app computes, with and without a private model for confidential customers", () => {
    const data = stateAfter(STORY_GROUPS.indexOf("data") + 1);
    expect(data.cost?.value).toContain(usd(optionMonthly(CHAT) + optionMonthly(INDEX) + optionMonthly(PRIVATE)));
    const final = stateAfter(STORY.length);
    expect(final.cost?.value).toContain(usd(optionMonthly(CHAT) + optionMonthly(INDEX)));
    expect(final.cost?.was).toContain(usd(PRIVATE_COST));
    for (const s of STORY_SCENES) expect(s.cue).toBeTruthy();
  });

  it("splits the route by customer once the data area comes in", () => {
    expect(stateAfter(2).deploy).toBeUndefined();
    const split = stateAfter(STORY.length).deploy?.split;
    expect(split).toBeDefined();
    expect(split!.fine + split!.restricted).toBe(CUSTOMERS.total);
    expect(split!.restricted).toBe(CUSTOMERS.restricted);
    expect(stateAfter(STORY.length).deploy?.by).toEqual(["data", "tech"]);
  });
});
