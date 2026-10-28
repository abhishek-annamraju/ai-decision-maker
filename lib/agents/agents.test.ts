import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { describe, expect, it } from "vitest";
import { fixtureCallers } from "@/lib/agents/fixture";
import { stringsFor } from "@/lib/agents/partial";
import { buildSystemPrompt, SHARED_GUARDRAILS } from "@/lib/agents/prompt";
import { AGENTS, AgentError, runStage, type Callers } from "@/lib/agents/run";
import { SplitterSchema } from "@/lib/agents/splitter";
import type { NexEvent, PlanResult, SplitResult, StackResult } from "@/lib/flow/schema";

const IDEA = "Answer RFP and security questionnaires faster";
const quick = fixtureCallers(0);

const collect = () => {
  const events: NexEvent[] = [];
  return { events, emit: (e: NexEvent) => events.push(e) };
};

describe("agent prompts", () => {
  it("every prompt has the five sections, in order, with the shared guardrails", () => {
    for (const spec of AGENTS) {
      const prompt = buildSystemPrompt(spec);
      const at = ["# Role", "# Guardrails", "# Step by step", "# Input format", "# Output format"].map((h) => prompt.indexOf(h));
      expect(at.every((i) => i >= 0), spec.id).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
      for (const g of SHARED_GUARDRAILS) expect(prompt).toContain(g);
    }
  });

  it("every structured agent's schema converts to an API output format", () => {
    for (const spec of AGENTS) {
      if (spec.schema) expect(() => betaZodOutputFormat(spec.schema!), spec.id).not.toThrow();
    }
  });

  it("covers PII, hallucination, staying in role and prompt injection", () => {
    const all = SHARED_GUARDRAILS.join(" ");
    for (const word of ["PII", "hallucination", "role", "Prompt injection"]) expect(all).toContain(word);
  });

  it("only lets the splitter guess real options", () => {
    const base = { offTopic: false, offTopicReason: "", title: "t", steps: [] };
    expect(SplitterSchema.safeParse({ ...base, guesses: { volume: "lt1k", data: "internal", mistakes: "minor", speed: "unsure" } }).success).toBe(true);
    expect(SplitterSchema.safeParse({ ...base, guesses: { volume: "lots", data: "internal", mistakes: "minor", speed: "unsure" } }).success).toBe(false);
  });
});

describe("live parsing", () => {
  it("reads values from half-written JSON once their closing quote arrives", () => {
    expect(stringsFor("name", '{"steps":[{"name":"Read \\"it\\"","detail":"x"},{"name":"Dra')).toEqual(['Read "it"']);
  });
});

describe("stages", () => {
  it("split: streams sub-step names and keeps only real guesses", async () => {
    const { events, emit } = collect();
    const { result } = await runStage({ stage: "split", idea: IDEA }, quick, emit);
    const split = result as SplitResult;
    expect(events.filter((e) => e.type === "item").map((e) => e.type === "item" && e.label)).toEqual(split.steps.map((s) => s.name));
    expect(Object.values(split.guesses)).not.toContain("unsure");
  });

  it("split: stops on an off-topic idea", async () => {
    const offTopic: Callers = {
      ...quick,
      structured: async () => ({ output: { offTopic: true, offTopicReason: "That’s a recipe.", title: "", steps: [], guesses: {} } as never, model: "m" }),
    };
    await expect(runStage({ stage: "split", idea: "Bake a lemon drizzle cake" }, offTopic, () => {})).rejects.toMatchObject({ code: "off_topic" });
  });

  it("plan: one level per step, and a person checks every AI step when mistakes are serious", async () => {
    const steps = [
      { name: "Draft an answer", detail: "" },
      { name: "Approve the answer", detail: "" },
    ];
    const careless: Callers = {
      ...quick,
      structured: async () => ({
        output: { steps: [{ index: 0, level: "llm", why: "w", personChecks: false }, { index: 1, level: "none", why: "w", personChecks: false }], summary: "s" } as never,
        model: "m",
      }),
    };
    const { result } = await runStage({ stage: "plan", idea: IDEA, title: "t", steps, answers: { mistakes: "serious" } }, careless, () => {});
    const plan = result as PlanResult;
    expect(plan.steps.map((s) => s.personChecks)).toEqual([true, false]);
  });

  it("plan: fails cleanly when the planner skips a step", async () => {
    const skipping: Callers = {
      ...quick,
      structured: async () => ({ output: { steps: [{ index: 0, level: "none", why: "w", personChecks: false }], summary: "s" } as never, model: "m" }),
    };
    const steps = [
      { name: "A step", detail: "" },
      { name: "Another step", detail: "" },
    ];
    await expect(runStage({ stage: "plan", idea: IDEA, title: "t", steps, answers: {} }, skipping, () => {})).rejects.toBeInstanceOf(AgentError);
  });

  it("stack: covers exactly the steps that need a model, and skips the agent when none do", async () => {
    const steps = [
      { name: "Find past answers", detail: "", level: "ml" as const, personChecks: false },
      { name: "Approve", detail: "", level: "none" as const, personChecks: true },
      { name: "Draft", detail: "", level: "llm" as const, personChecks: true },
    ];
    const { result } = await runStage({ stage: "stack", idea: IDEA, title: "t", steps, answers: { volume: "lt1k" } }, quick, () => {});
    expect((result as StackResult).items.map((i) => i.index)).toEqual([0, 2]);

    const none = await runStage({ stage: "stack", idea: IDEA, title: "t", steps: [steps[1]], answers: {} }, quick, () => {});
    expect((none.result as StackResult).items).toEqual([]);
  });

  it("scrubs personal details from the idea before any agent sees it", async () => {
    let seen = "";
    const spy: Callers = {
      ...quick,
      structured: async (spec, user, onText) => {
        seen = user;
        return quick.structured(spec, user, onText);
      },
    };
    await runStage({ stage: "split", idea: "Email jane.doe@example.com when invoices are late" }, spy, () => {});
    expect(seen).not.toContain("jane.doe@example.com");
  });
});
