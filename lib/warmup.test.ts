import { describe, expect, it } from "vitest";
import { fitOf } from "@/lib/engine";
import { RUNG_TASKS, VOLUMES, agentVsAutomation, costGuesses, monthlyCostAt } from "@/lib/warmup";

describe("warm-up", () => {
  it("grades the rung tasks with the mission fit rules", () => {
    const invoice = RUNG_TASKS.find((t) => t.id === "invoice")!;
    expect(fitOf(invoice, "none")).toBe("ideal");
    expect(fitOf(invoice, "automation")).toBe("acceptable");
    expect(fitOf(invoice, "agent")).toBe("over");
  });

  it("computes the agent-vs-automation ratio from the catalog prices", () => {
    expect(agentVsAutomation()).toBe(80);
    expect(costGuesses()).toEqual([2, 10, 80]);
  });

  it("scales cost linearly with volume and never goes negative", () => {
    expect(monthlyCostAt("none", 1_000_000)).toBe(0);
    expect(monthlyCostAt("agent", 100_000)).toBe(monthlyCostAt("agent", 10_000) * 10);
    for (const v of VOLUMES) expect(monthlyCostAt("llm", v)).toBeGreaterThan(0);
  });
});
