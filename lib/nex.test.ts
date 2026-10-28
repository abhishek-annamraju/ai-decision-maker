import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MISSIONS } from "@/lib/missions";
import { NEX_EMOTIONS, nexForCard, nexForStep, nexForVerdict } from "@/lib/nex";

describe("Nex", () => {
  it("has a sprite for every emotion", () => {
    for (const e of NEX_EMOTIONS) {
      expect(existsSync(resolve(__dirname, `../public/nex/${e}.webp`)), e).toBe(true);
    }
  });

  it("reacts differently to over- and under-using AI", () => {
    expect(nexForStep("over").emotion).toBe("confused");
    expect(nexForStep("under").emotion).toBe("idea");
  });

  it("has a line for every card in every mission, before and after a choice", () => {
    for (const m of MISSIONS) {
      for (const c of m.cards) {
        for (const outcome of [null, "recommended", "tradeoff", "scene"] as const) {
          expect(nexForCard(c, outcome).line.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("names the weak meters when work is needed", () => {
    expect(nexForVerdict("rework", ["Risk"]).line).toContain("Risk");
  });
});
