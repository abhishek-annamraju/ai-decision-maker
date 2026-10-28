import { describe, expect, it } from "vitest";
import { advisor } from "@/lib/agents/advisor";
import { intake } from "@/lib/agents/intake";
import { AGENTS, PipelineError, runPipeline, type AgentCall } from "@/lib/agents/pipeline";
import { buildSystemPrompt, SHARED_GUARDRAILS, type AgentSpec } from "@/lib/agents/prompt";
import { FIXTURE_ANALYSIS, fixtureCaller } from "@/lib/idea/fixture";
import { IdeaAnalysisSchema, type AnalyzeEvent } from "@/lib/idea/schema";

const IDEA = "Auto-match supplier invoices to purchase orders";

/** Wraps the fixture caller so a test can override one agent's answer and record what each received. */
function caller(overrides: Partial<Record<AgentSpec["id"], unknown>> = {}, seen: Record<string, string> = {}): AgentCall {
  const base = fixtureCaller(0);
  return async (spec, user, onText) => {
    seen[spec.id] = user;
    if (spec.id in overrides) return { output: overrides[spec.id] as never, model: "test" };
    return base(spec, user, onText);
  };
}

describe("agent prompts", () => {
  it("one agent per step of the journey, in order", () => {
    expect(AGENTS.map((a) => a.id)).toEqual(["intake", "splitter", "planner", "advisor"]);
    expect(AGENTS.map((a) => a.step)).toEqual([
      "Tell your idea",
      "Split it into sub-features",
      "Plan the level for each",
      "Let AI tell what works best",
    ]);
  });

  it.each(AGENTS.map((a) => [a.name, a] as const))("%s: Role, Guardrails, Step by step, Input and Output, in order", (_n, spec) => {
    const prompt = buildSystemPrompt(spec as AgentSpec);
    const headers = [...prompt.matchAll(/^# (.+)$/gm)].map((m) => m[1]);
    expect(headers).toEqual(["Role", "Guardrails", "Step by step", "Input format", "Output format"]);
    for (const g of SHARED_GUARDRAILS) expect(prompt).toContain(g);
    expect(spec.guardrails.length).toBeGreaterThan(0);
    expect(spec.steps.length).toBeGreaterThan(2);
  });

  it("guardrails cover PII, hallucination, staying in role and prompt injection", () => {
    const all = SHARED_GUARDRAILS.join(" ");
    for (const topic of [/personal details/i, /hallucination/i, /stay in your role/i, /prompt injection/i]) expect(all).toMatch(topic);
  });
});

describe("pipeline", () => {
  it("runs the four agents in order and streams progress", async () => {
    const events: AnalyzeEvent[] = [];
    const { analysis, model } = await runPipeline(IDEA, fixtureCaller(0), (e) => events.push(e));
    const stages = events.filter((e) => e.type === "stage").map((e) => (e.type === "stage" ? `${e.agent}:${e.status}` : ""));
    expect(stages).toEqual([
      "intake:start", "intake:done", "splitter:start", "splitter:done",
      "planner:start", "planner:done", "advisor:start", "advisor:done",
    ]);
    expect(events.filter((e) => e.type === "feature")).toHaveLength(4);
    expect(events.filter((e) => e.type === "level")).toHaveLength(4);
    // Levels only arrive after every sub-feature has been shown.
    const lastFeature = events.findLastIndex((e) => e.type === "feature");
    expect(events.findIndex((e) => e.type === "level")).toBeGreaterThan(lastFeature);
    expect(IdeaAnalysisSchema.safeParse(analysis).success).toBe(true);
    expect(analysis.subFeatures.map((s) => s.level)).toEqual(FIXTURE_ANALYSIS.subFeatures.map((s) => s.level));
    expect(model).toMatch(/fixture/);
  });

  it("gives each agent only tagged data from the agents before it", async () => {
    const seen: Record<string, string> = {};
    await runPipeline(IDEA, caller({}, seen), () => {});
    expect(seen.intake).toBe(`<idea>\n${IDEA}\n</idea>`);
    expect(seen.splitter).toMatch(/^<brief>/);
    expect(seen.splitter).not.toContain("offTopic");
    expect(seen.planner).toContain("<steps>");
    expect(seen.advisor).toContain("<plan>");
  });

  it("stops after intake when the idea is off-topic", async () => {
    const seen: Record<string, string> = {};
    const offTopic = { ...(await fixtureCaller(0)(intake, "", undefined)).output!, offTopic: true, offTopicReason: "Not a business idea." };
    await expect(runPipeline("write me a poem about cats", caller({ intake: offTopic }, seen), () => {})).rejects.toMatchObject({
      code: "off_topic",
      message: "Not a business idea.",
    });
    expect(Object.keys(seen)).toEqual(["intake"]);
  });

  it("fails cleanly when the planner skips a step", async () => {
    const plan = { levels: FIXTURE_ANALYSIS.subFeatures.slice(1).map((s, i) => ({ index: i + 1, level: s.level, acceptable: [], why: s.why })) };
    await expect(runPipeline(IDEA, caller({ planner: plan }), () => {})).rejects.toBeInstanceOf(PipelineError);
  });

  it("keeps a human-gated decision with a person, whatever the planner says", async () => {
    const plan = { levels: FIXTURE_ANALYSIS.subFeatures.map((s, index) => ({ index, level: "agent", acceptable: ["agent"], why: s.why })) };
    const { analysis } = await runPipeline(IDEA, caller({ planner: plan }), () => {});
    const gate = analysis.subFeatures.find((s) => s.humanGate)!;
    expect(gate.level).toBe("none");
    expect(gate.acceptable).not.toContain("none");
  });

  it("scrubs personal details an agent writes", async () => {
    const leaky = { recommendation: "Email jane.doe@example.com for approval.", watchOuts: ["Call 555-123-4567."], lesson: "Keep it simple." };
    const { analysis } = await runPipeline(IDEA, caller({ advisor: leaky }), () => {});
    expect(analysis.recommendation).not.toContain("jane.doe@example.com");
    expect(analysis.watchOuts[0]).not.toContain("555-123-4567");
  });

  it("the advisor may not change the plan: its output has no levels", () => {
    expect(Object.keys((advisor.schema as unknown as { shape: object }).shape)).toEqual(["recommendation", "watchOuts", "lesson"]);
  });
});
