import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { describe, expect, it } from "vitest";
import { fixtureCallers } from "@/lib/agents/fixture";
import { stringsFor } from "@/lib/agents/partial";
import { buildSystemPrompt, SHARED_GUARDRAILS } from "@/lib/agents/prompt";
import { AGENTS, AgentError, cleanQuestions, runStage, type Callers } from "@/lib/agents/run";
import type { Fact, Question } from "@/lib/flow/questions";
import { QuestionerSchema } from "@/lib/agents/questioner";
import type { AskResult, NexEvent, PlanResult, SplitResult, StackResult } from "@/lib/flow/schema";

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

  it("only lets the questioner use known levers", () => {
    const q = { topic: "t", icon: "form", ask: "a", why: "w", unit: "", options: [{ label: "x", amount: null }], multi: false, suggested: [0] };
    expect(QuestionerSchema.safeParse({ questions: [{ ...q, lever: "budget" }] }).success).toBe(true);
    expect(QuestionerSchema.safeParse({ questions: [{ ...q, lever: "vibes" }] }).success).toBe(false);
  });
});

describe("live parsing", () => {
  it("reads values from half-written JSON once their closing quote arrives", () => {
    expect(stringsFor("name", '{"steps":[{"name":"Read \\"it\\"","detail":"x"},{"name":"Dra')).toEqual(['Read "it"']);
  });
});

describe("stages", () => {
  it("split: streams sub-step names as they are written", async () => {
    const { events, emit } = collect();
    const { result } = await runStage({ stage: "split", idea: IDEA }, quick, emit);
    const split = result as SplitResult;
    expect(events.filter((e) => e.type === "item").map((e) => e.type === "item" && e.label)).toEqual(split.steps.map((s) => s.name));
  });

  it("ask: questions are written for the idea and cover the required levers", async () => {
    const { result } = await runStage({ stage: "ask", idea: IDEA, title: "t", steps: [{ name: "Draft answers", detail: "" }] }, quick, () => {});
    const { questions } = result as AskResult;
    expect(questions[0].ask).toMatch(/questionnaires/);
    for (const lever of ["scale", "budget", "data", "accuracy", "speed", "hosting"]) expect(questions.map((q) => q.lever)).toContain(lever);
  });

  it("ask: drops unusable questions and fixes a pick that points nowhere", () => {
    const q = (over: Partial<Question>): Question => ({
      lever: "speed",
      topic: "t",
      icon: "calendar",
      ask: "a",
      why: "w",
      unit: "",
      options: [
        { label: "x", amount: null },
        { label: "y", amount: null },
      ],
      multi: false,
      suggested: [0],
      ...over,
    });
    const cleaned = cleanQuestions([q({ suggested: [7] }), q({}), q({ lever: "data", options: [{ label: "only", amount: null }] }), q({ lever: "other" }), q({ lever: "other" })]);
    expect(cleaned.map((x) => x.lever)).toEqual(["speed", "other", "other"]);
    expect(cleaned[0].suggested).toEqual([0]);
  });

  it("ask: keeps several picks only where several answers make sense", () => {
    const base: Question = {
      lever: "hosting",
      topic: "t",
      icon: "data",
      ask: "a",
      why: "w",
      unit: "",
      options: [
        { label: "AWS", amount: null },
        { label: "Azure", amount: null },
        { label: "GCP", amount: null },
      ],
      multi: true,
      suggested: [2, 0, 0],
    };
    expect(cleanQuestions([base])[0]).toMatchObject({ multi: true, suggested: [0, 2] });
    // A budget needs one number, so it is single choice whatever the agent says.
    expect(cleanQuestions([{ ...base, lever: "budget" }])[0]).toMatchObject({ multi: false, suggested: [2] });
  });

  it("split: stops on an off-topic idea", async () => {
    const offTopic: Callers = {
      ...quick,
      structured: async () => ({ output: { offTopic: true, offTopicReason: "That’s a recipe.", title: "", steps: [] } as never, model: "m" }),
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
        output: {
          steps: [
            { index: 0, level: "llm", why: "w", personChecks: false, tag: "t", example: "e", icon: "edit" },
            { index: 1, level: "none", why: "w", personChecks: false, tag: "t", example: "e", icon: "quality" },
          ],
          summary: "s",
        } as never,
        model: "m",
      }),
    };
    const serious: Fact = { lever: "accuracy", topic: "t", question: "q", answer: "Legal exposure", amount: 3, unit: "" };
    const { result } = await runStage({ stage: "plan", idea: IDEA, title: "t", steps, facts: [serious] }, careless, () => {});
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
    await expect(runStage({ stage: "plan", idea: IDEA, title: "t", steps, facts: [] }, skipping, () => {})).rejects.toBeInstanceOf(AgentError);
  });

  it("stack: covers every sub-step, AI or not", async () => {
    const steps = [
      { name: "Find past answers", detail: "", level: "ml" as const, personChecks: false },
      { name: "Approve", detail: "", level: "none" as const, personChecks: true },
      { name: "Draft", detail: "", level: "llm" as const, personChecks: true },
    ];
    const volume: Fact = { lever: "scale", topic: "t", question: "q", answer: "10 to 50", amount: 30, unit: "questionnaires" };
    const { result } = await runStage({ stage: "stack", idea: IDEA, title: "t", steps, facts: [volume] }, quick, () => {});
    expect((result as StackResult).items.map((i) => i.index)).toEqual([0, 1, 2]);
  });

  it("chat: streams Nex's reply about a card, with the card sent as data", async () => {
    let sent = "";
    const spy: Callers = {
      ...quick,
      chat: async (spec, messages, onDelta) => {
        sent = messages[0].content;
        return quick.chat(spec, messages, onDelta);
      },
    };
    const { events, emit } = collect();
    const { result } = await runStage(
      { stage: "chat", idea: IDEA, title: "t", context: "Sub-step: Draft answers", messages: [{ role: "user", content: "Why a language model?" }] },
      spy,
      emit
    );
    expect(sent).toMatch(/^<card>\n[\s\S]*Sub-step: Draft answers\n<\/card>\n\nWhy a language model\?$/);
    expect(events.filter((e) => e.type === "delta").map((e) => (e.type === "delta" ? e.text : "")).join("")).toBe((result as { reply: string }).reply);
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
