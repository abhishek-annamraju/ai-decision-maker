import { describe, expect, it } from "vitest";
import { agentVsAutomation, finished, finishedVerdict, hostingChoice, showcaseMission } from "@/lib/showcase";

describe("how-it-works showcase", () => {
  it("locks the public API for CUI and recommends the government region", () => {
    expect(hostingChoice.locked.map((l) => l.option.id)).toEqual(["public"]);
    expect(hostingChoice.option.id).toBe("govcloud");
    expect(hostingChoice.costAfter).toBeGreaterThan(hostingChoice.costBefore);
  });

  it("finishes every card and ends ready to pilot", () => {
    expect(finished.answers.length).toBeGreaterThan(4);
    expect(finished.answers.map((a) => a.cardId)).toContain("geo");
    expect(finishedVerdict.level).toBe("ready");
  });

  it("uses the catalog's prices for the cost gap", () => {
    expect(agentVsAutomation).toBe(80);
    expect(showcaseMission.id).toBe("rfp");
  });
});
