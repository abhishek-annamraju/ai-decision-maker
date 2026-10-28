import { describe, expect, it } from "vitest";
import { ANSWER_LINES, IDEA, MONTHLY_TOTAL, SCENES, STACK_LINES, STEPS, TOTAL, frameAt, sceneStart } from "@/lib/howVideo";

describe("how-it-works video timeline", () => {
  it("starts empty and ends with everything shown", () => {
    const start = frameAt(0);
    expect([start.scene, start.ideaChars, start.steps, start.answers, start.levels, start.stackLines, start.total]).toEqual([0, 0, 0, 0, 0, 0, 0]);
    const end = frameAt(TOTAL);
    expect(end.done).toBe(true);
    expect(end.ideaChars).toBe(IDEA.length);
    expect(end.steps).toBe(STEPS.length);
    expect(end.picked).toBe(true);
    expect(end.answers).toBe(ANSWER_LINES.length);
    expect(end.stackLines).toBe(STACK_LINES.length);
    expect(end.total).toBeCloseTo(MONTHLY_TOTAL);
  });

  it("plays the five scenes in order", () => {
    expect(SCENES).toHaveLength(5);
    for (let i = 0; i < SCENES.length; i++) expect(frameAt(sceneStart(i) + 10).scene).toBe(i);
  });

  it("never runs backwards", () => {
    let prev = frameAt(0);
    for (let ms = 50; ms <= TOTAL; ms += 50) {
      const f = frameAt(ms);
      for (const k of ["ideaChars", "steps", "answers", "levels", "stackLines", "total"] as const) expect(f[k]).toBeGreaterThanOrEqual(prev[k]);
      prev = f;
    }
  });

  it("shows a real example: an unticked extra step, a model per AI step, and a computed cost", () => {
    expect(STEPS.some((s) => !s.chosen)).toBe(true);
    expect(STACK_LINES.length).toBeGreaterThan(0);
    expect(MONTHLY_TOTAL).toBeGreaterThan(0);
    expect(ANSWER_LINES).toHaveLength(4);
  });
});
