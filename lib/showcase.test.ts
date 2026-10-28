import { describe, expect, it } from "vitest";
import { brokenDown, finished, finishedVerdict, showcaseMission, withCui } from "@/lib/showcase";

describe("how-it-works showcase", () => {
  it("breaks the RFP mission down onto the recommended rungs", () => {
    expect(showcaseMission.id).toBe("rfp");
    for (const s of showcaseMission.steps) expect(brokenDown.stepTiers[s.id]).toBe(s.ideal);
    expect(withCui.flags.sensitivity).toBe("cui");
  });

  it("finishes every card, including geopolitics, and ends ready to pilot", () => {
    expect(finished.answers.map((a) => a.cardId)).toContain("geo");
    expect(finished.build.env).toBe("govcloud");
    expect(finishedVerdict.level).toBe("ready");
  });
});
