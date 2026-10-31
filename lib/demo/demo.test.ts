import { describe, expect, it } from "vitest";
import { DEMO_ANSWERS, DEMO_FACTS, DEMO_KEPT, DEMO_PLAN, DEMO_QUESTIONS, DEMO_REPORT, DEMO_STACK } from "@/lib/demo/deltek";
import { ACT, HOLD, beatsOf, findCue, locate, scene, startsOf, streamMs, titlePlan, type PlayerStep } from "@/lib/demo/player";
import { DEMO_BEATS, DEMO_SCENES, DEMO_STEPS_PLAYED } from "@/lib/demo/script";
import { budgetCapOf, isAnswered } from "@/lib/flow/questions";
import { hastyCost, optionMonthly, stackCost, usd } from "@/lib/flow/cost";
import { BASE_COST, BIDS, DECISIONS, DRAFT, EXTRACT, LIBRARY, PARTS, PRIVATE, PRIVATE_COST, partsAfter, STORY, STORY_BEATS, STORY_FILES, STORY_GROUPS, STORY_SCENES, STORY_STEPS, STORY_TAKEAWAY, PACE, stateAfter, storyBeats } from "@/lib/demo/decisions";
import { existsSync } from "node:fs";
import { join } from "node:path";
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

  it("plays as one continuous picture: a hook, the areas, then the takeaway", () => {
    expect(STORY_BEATS.every((b) => b.kind === "scene")).toBe(true);
    expect(STORY_BEATS).toHaveLength(STORY_SCENES.length);
    expect(STORY_SCENES[0]).toMatchObject({ id: "hook", phase: "intro" });
    expect(STORY_SCENES[1]).toMatchObject({ id: "split", phase: "intro", cue: '[data-story="parts"]' });
    expect(STORY_SCENES.at(-1)).toMatchObject({ id: "final", caption: STORY_TAKEAWAY });
    for (const s of STORY_SCENES) expect(s.cue).toBeTruthy();
  });

  it("evolves the decisions step by step until all seven are settled", () => {
    expect(Object.keys(stateAfter(0))).toHaveLength(0);
    expect(Object.keys(stateAfter(1))).toEqual(["ai"]);
    expect(stateAfter(1).ai?.value).toMatch(/none for prices/);
    const final = stateAfter(STORY.length);
    expect(Object.keys(final).sort()).toEqual([...DECISIONS].sort());
    // The model is refined three times, remembering what it was: size, then origin, then the named model.
    expect(final.model?.by).toEqual(["cost", "data", "tech"]);
    expect(final.model?.value).toBe(DRAFT.model);
  });

  it("quotes costs the app computes, with and without a private AI for the secret bids", () => {
    const base = optionMonthly(DRAFT) + optionMonthly(LIBRARY) + optionMonthly(EXTRACT);
    expect(stateAfter(2).cost?.value).toContain(usd(base));
    expect(stateAfter(STORY_GROUPS.indexOf("data") + 1).cost?.value).toContain(usd(base + optionMonthly(PRIVATE)));
    const final = stateAfter(STORY.length);
    expect(final.cost?.value).toContain(usd(base));
    expect(final.cost?.was).toContain(usd(PRIVATE_COST));
  });

  it("splits the idea into sub-parts, each with its own level of AI and cost, summing to the total", () => {
    // Before the work itself is weighed, nothing is settled; after it, every part has a level.
    expect(partsAfter(0).parts.every((p) => p.level === null && p.cost === null)).toBe(true);
    const work = partsAfter(1).parts;
    expect(work.map((p) => p.level)).toEqual(PARTS.map((p) => p.level));
    expect(work.filter((p) => p.level === "llm")).toHaveLength(1);
    expect(work.find((p) => /price/.test(p.name))?.level).toBe("none");
    // Cost prices each part; the parts add up to the cost decision, with and without the private AI.
    const sum = (n: number) => partsAfter(n).parts.reduce((t, p) => t + (p.cost ?? 0), 0);
    expect(sum(2)).toBeCloseTo(BASE_COST);
    expect(stateAfter(2).cost?.value).toContain(usd(sum(2)));
    expect(sum(3)).toBeCloseTo(PRIVATE_COST);
    expect(sum(STORY.length)).toBeCloseTo(BASE_COST);
    expect(partsAfter(STORY.length).parts.filter((p) => p.cost === 0)).toHaveLength(PARTS.filter((p) => !p.option).length);
  });

  it("splits normal and secret bids once data and law come in, and keeps AI away from the secret ones", () => {
    expect(stateAfter(2).deploy).toBeUndefined();
    const deploy = stateAfter(STORY.length).deploy;
    expect(deploy?.split?.ok).toBe(BIDS.total - BIDS.secret);
    expect(deploy?.split?.held).toBe(BIDS.secret);
    expect(deploy?.by).toEqual(["data", "people"]);
    expect(deploy?.value).toMatch(/secret bids: no AI/);
  });

  it("carries three surprises: no AI for prices, a person signs every answer, no AI for secret bids", () => {
    const final = stateAfter(STORY.length);
    expect(final.ai?.value).toMatch(/none for prices/);
    expect(final.review?.value).toMatch(/signs off every answer/);
    expect(final.deploy?.value).toMatch(/no AI/);
  });

  it("plays as scripted by default, and in 60 to 75 seconds with cards at the recording speed", () => {
    expect(storyBeats()).toBe(STORY_BEATS);
    const beats = storyBeats(2);
    const real = beats.reduce((t, b) => t + b.ms, 0) / 2;
    expect(real).toBeGreaterThanOrEqual(60_000);
    expect(real).toBeLessThanOrEqual(75_000);
    const ids = beats.map((b) => (b.kind === "scene" ? b.scene.id : b.kind));
    expect(ids[0]).toBe("title-card");
    expect(ids.at(-1)).toBe("end-card");
    expect(ids.slice(1, -1)).toEqual(STORY_SCENES.map((s) => s.id));
    // Every caption still holds long enough to finish reading; the summary stays up at least five seconds.
    for (const b of beats) if (b.kind === "scene" && b.scene.caption) expect(b.ms / 2).toBeGreaterThanOrEqual(PACE.hold);
    const final = beats.find((b) => b.kind === "scene" && b.scene.phase === "final")!;
    expect(final.ms / 2).toBeGreaterThanOrEqual(PACE.final);
  });

  it("ships the video and carousel the page offers for download", () => {
    for (const f of Object.values(STORY_FILES)) expect(existsSync(join(process.cwd(), "public", f))).toBe(true);
  });
});
