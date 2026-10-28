import { describe, expect, it } from "vitest";
import { answerCard, chooseTier, ctxOf, lockReason, meters, monthlyCost, newRun, nextCard, recommendedId, verdict } from "@/lib/engine";
import { FIXTURE_ANALYSIS } from "@/lib/idea/fixture";
import { featureNames } from "@/lib/idea/partial";
import { IdeaAnalysisSchema } from "@/lib/idea/schema";
import { analysisToMission, ideaId } from "@/lib/idea/toMission";
import type { Mission, Run } from "@/lib/types";

const IDEA = "Auto-match supplier invoices to purchase orders";

function playRecommended(mission: Mission, tiers: (ideal: string) => string = (i) => i): Run {
  let r = mission.steps.reduce((run, s) => chooseTier(run, s.id, tiers(s.ideal) as never), newRun(mission));
  for (let c = nextCard(mission, r); c; c = nextCard(mission, r)) {
    const ctx = ctxOf(r);
    r = answerCard(mission, r, c.id, recommendedId(c, ctx) ?? c.options.find((o) => !lockReason(o, ctx))!.id);
  }
  return r;
}

describe("streaming sub-feature names", () => {
  it("finds names whose closing quote has arrived, and nothing else", () => {
    const partial = '{"title":"X","subFeatures":[{"name":"Read the \\"invoice\\"","level":"ml"},{"name":"Match to the P';
    expect(featureNames(partial)).toEqual(['Read the "invoice"']);
  });
});

describe("analysis → mission", () => {
  it("the fixture matches the schema Claude must follow", () => {
    expect(IdeaAnalysisSchema.safeParse(FIXTURE_ANALYSIS).success).toBe(true);
  });

  it("builds a playable mission from Claude's analysis", () => {
    const m = analysisToMission(FIXTURE_ANALYSIS, IDEA, "claude-opus-5-5");
    expect(m.id).toBe(ideaId(IDEA));
    expect(m.steps.map((s) => s.ideal)).toEqual(["ml", "none", "llm", "none"]);
    expect(m.initialFlags).toEqual({ sensitivity: "confidential" });
    expect(m.ai?.model).toBe("claude-opus-5-5");
    expect(newRun(m).flags.sensitivity).toBe("confidential");
  });

  it("clamps odd numbers and keeps human-owned steps with people", () => {
    const odd = structuredClone(FIXTURE_ANALYSIS);
    odd.budgetMonthly = -5;
    odd.volume.amount = Number.NaN;
    odd.subFeatures[0].callsPerTask = 1e9;
    odd.subFeatures[3].level = "agent";
    odd.subFeatures[2].acceptable = ["llm", "llm", "agent"];
    const m = analysisToMission(odd, IDEA, "m");
    expect(m.budgetMonthly).toBe(50);
    expect(m.volume.amount).toBe(1);
    expect(m.steps[0].callsPerUnit).toBe(200);
    expect(m.steps[3].ideal).toBe("none");
    expect(m.steps[2].acceptable).toEqual(["agent"]);
  });

  it("plays the recommended way to a pilot-ready build within budget", () => {
    const m = analysisToMission(FIXTURE_ANALYSIS, IDEA, "m");
    const r = playRecommended(m);
    expect(verdict(meters(m, r)).level).toBe("ready");
    expect(monthlyCost(m, r).total).toBeLessThanOrEqual(m.budgetMonthly);
  });
});

describe("generic lever deck", () => {
  const base = (sensitivity: string) =>
    analysisToMission({ ...FIXTURE_ANALYSIS, dataSensitivity: sensitivity as never }, IDEA, "m");

  it.each(["public", "confidential", "personal", "regulated"])("completes for %s data with valid recommendations", (s) => {
    const m = base(s);
    const r = playRecommended(m);
    for (const a of r.answers) {
      const card = m.cards.find((c) => c.id === a.cardId)!;
      expect(card.options.map((o) => o.id)).toContain(a.optionId);
    }
    expect(r.answers.map((a) => a.cardId)).toContain("people");
  });

  it("locks the public API for regulated data and asks about residency", () => {
    const m = base("regulated");
    const r = playRecommended(m);
    expect(r.build.env).toBe("govcloud");
    expect(r.answers.map((a) => a.cardId)).toContain("geo");
    const env = m.cards.find((c) => c.id === "env")!;
    const pub = env.options.find((o) => o.id === "public")!;
    expect(lockReason(pub, ctxOf(newRun(m)))).toMatch(/regulated/);
  });

  it("skips every model question when the player keeps AI out", () => {
    const m = base("confidential");
    const r = playRecommended(m, () => "none");
    const ids = r.answers.map((a) => a.cardId);
    expect(ids).toContain("env-rules");
    for (const id of ["env", "geo", "model", "quality", "spike"]) expect(ids).not.toContain(id);
  });
});
