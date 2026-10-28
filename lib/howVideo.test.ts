import { describe, expect, it } from "vitest";
import { IDEA, RECOMMENDATION, SCENES, SUB_FEATURES, TOTAL, frameAt, sceneStart } from "@/lib/howVideo";

describe("how-it-works video timeline", () => {
  it("starts empty and ends with everything shown", () => {
    const start = frameAt(0);
    expect([start.scene, start.ideaChars, start.features, start.levels, start.words]).toEqual([0, 0, 0, 0, 0]);
    const end = frameAt(TOTAL);
    expect(end.done).toBe(true);
    expect(end.ideaChars).toBe(IDEA.length);
    expect(end.features).toBe(SUB_FEATURES.length);
    expect(end.levels).toBe(SUB_FEATURES.length);
    expect(end.text).toBe(RECOMMENDATION);
  });

  it("plays the scenes in order, one step at a time", () => {
    for (let i = 0; i < SCENES.length; i++) expect(frameAt(sceneStart(i) + 10).scene).toBe(i);
    const midSplit = frameAt(sceneStart(1) + SCENES[1].duration / 2);
    expect(midSplit.features).toBeGreaterThan(0);
    expect(midSplit.features).toBeLessThan(SUB_FEATURES.length);
    expect(midSplit.levels).toBe(0);
  });

  it("never runs backwards", () => {
    let prev = frameAt(0);
    for (let ms = 50; ms <= TOTAL; ms += 50) {
      const f = frameAt(ms);
      expect(f.ideaChars).toBeGreaterThanOrEqual(prev.ideaChars);
      expect(f.features).toBeGreaterThanOrEqual(prev.features);
      expect(f.levels).toBeGreaterThanOrEqual(prev.levels);
      expect(f.words).toBeGreaterThanOrEqual(prev.words);
      prev = f;
    }
  });

  it("recommends from the engine's numbers", () => {
    expect(RECOMMENDATION).toMatch(/^3 of 5 sub-features need no AI model/);
    expect(RECOMMENDATION).toContain("ready to pilot");
  });
});
