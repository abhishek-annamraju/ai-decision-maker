import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { describe, expect, it } from "vitest";
import { fixtureCallers } from "@/lib/agents/fixture";
import { partialString, stringsFor } from "@/lib/agents/partial";
import { buildSystemPrompt, SHARED_GUARDRAILS } from "@/lib/agents/prompt";
import { AGENTS, AgentError, cleanQuestions, runStage, type Callers } from "@/lib/agents/run";
import { REQUIRED_LEVERS, type Fact, type Question } from "@/lib/flow/questions";
import { QuestionerSchema } from "@/lib/agents/questioner";
import type { AskResult, ChatResult, NexEvent, PlanResult, ReportResult, SplitResult, StackResult } from "@/lib/flow/schema";
import { REPORT_DIMENSIONS } from "@/lib/agents/reporter";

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

  it("reads a reply that is still being written", () => {
    expect(partialString("reply", '{"reply":"Good \\"call\\". Try')).toBe('Good "call". Try');
    expect(partialString("reply", '{"reply":"Half an escape \\')).toBe("Half an escape ");
    expect(partialString("reply", '{"change":null')).toBe("");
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
    for (const lever of REQUIRED_LEVERS) expect(questions.map((q) => q.lever)).toContain(lever);
    // The rest are chosen for the idea: the RFP questions ask about audit trails, not speed.
    expect(questions.map((q) => q.lever)).toContain("audit");
    expect(questions.map((q) => q.lever)).not.toContain("speed");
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
            { index: 0, level: "llm", why: "w", personChecks: false, tag: "t", example: "e", icon: "edit", alternatives: [{ level: "llm", tradeoff: "same" }, { level: "ml", tradeoff: "cheaper" }], factors: ["a", "b", "c", "d", "e"].map((label) => ({ label, from: "task" as const, lever: "other" as const })) },
            { index: 1, level: "none", why: "w", personChecks: false, tag: "t", example: "e", icon: "quality", alternatives: [], factors: [{ label: "Needs sign-off", from: "task" as const, lever: "audit" as const }] },
          ],
          factors: [
            { lever: "accuracy", weight: 3, from: "inferred", note: "Wrong answers are serious." },
            { lever: "accuracy", weight: 1, from: "answers", note: "A duplicate." },
            { lever: "fairness", weight: 7.4, from: "answers", note: "Not asked, so inferred." },
            { lever: "other", weight: 2, from: "inferred", note: "Not a factor to rate." },
          ],
          summary: "s",
          answersSummary: "a",
        } as never,
        model: "m",
      }),
    };
    const serious: Fact = { lever: "accuracy", topic: "t", question: "q", answer: "Legal exposure", amount: 3, unit: "" };
    const { result } = await runStage({ stage: "plan", idea: IDEA, title: "t", steps, facts: [serious] }, careless, () => {});
    const plan = result as PlanResult;
    expect(plan.steps.map((s) => s.personChecks)).toEqual([true, false]);
    // An alternative that repeats the chosen level is dropped.
    expect(plan.steps[0].alternatives.map((a) => a.level)).toEqual(["ml"]);
    // At most four decision factors per step.
    expect(plan.steps[0].factors).toHaveLength(4);
    expect(plan.steps[1].factors[0].label).toBe("Needs sign-off");
    // Ratings: one per factor, weights 1 to 3, and “from answers” only for what the user answered.
    expect(plan.factors).toEqual([
      { lever: "accuracy", weight: 3, from: "answers", note: "Wrong answers are serious." },
      { lever: "fairness", weight: 3, from: "inferred", note: "Not asked, so inferred." },
    ]);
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
    const { result } = await runStage({ stage: "stack", idea: IDEA, title: "t", steps, facts: [volume], factors: [] }, quick, () => {});
    const stack = result as StackResult;
    expect(stack.items.map((i) => i.index)).toEqual([0, 1, 2]);
    // Up to three options per step, with a recommended one that exists.
    for (const it of stack.items) {
      expect(it.options.length).toBeGreaterThan(0);
      expect(it.options.length).toBeLessThanOrEqual(3);
      expect(it.options[it.recommended]).toBeDefined();
    }
    expect(stack.items[2].options.map((o) => o.model)).toContain("GPT-5 mini");
    // Every step also says what “AI everywhere” would use, for the report, varied as a real team would.
    for (const it of stack.items) expect(it.hasty.model).toBeTruthy();
    expect(new Set(stack.items.map((it) => it.hasty.model)).size).toBe(3);
    // Self-hosted and private-network options carry their infrastructure as a fixed monthly cost.
    const selfHosted = stack.items[0].options.find((o) => o.deployment === "self-hosted");
    expect(selfHosted?.usdPerMonthFixed).toBeGreaterThan(0);
    expect(stack.items[2].options.find((o) => o.deployment === "private")?.usdPerMonthFixed).toBeGreaterThan(0);
    // Compliance that likely applies, pointing only at real steps.
    expect(stack.compliance.map((c) => c.name)).toContain("GDPR");
    for (const c of stack.compliance) for (const i of c.steps) expect(i).toBeLessThan(steps.length);
  });

  it("chat: streams Nex's reply about a card, with the card sent as data", async () => {
    let sent = "";
    const spy: Callers = {
      ...quick,
      structured: async (spec, user, onText) => {
        if (typeof user !== "string") sent = user[0].content;
        return quick.structured(spec, user, onText);
      },
    };
    const { events, emit } = collect();
    const { result } = await runStage(
      { stage: "chat", idea: IDEA, title: "t", mode: "plan", context: "Mode: plan\nSub-step: Draft answers", messages: [{ role: "user", content: "Why a language model?" }] },
      spy,
      emit
    );
    expect(sent).toMatch(/^<card>\n[\s\S]*Sub-step: Draft answers\n<\/card>\n\nWhy a language model\?$/);
    const chat = result as ChatResult;
    expect(events.filter((e) => e.type === "delta").map((e) => (e.type === "delta" ? e.text : "")).join("")).toBe(chat.reply);
    expect(chat.change).toBeNull();
  });

  it("chat: proposes a change that fits the card it is on", async () => {
    const ask = (mode: "plan" | "stack") =>
      runStage({ stage: "chat", idea: IDEA, title: "t", mode, context: `Mode: ${mode}`, messages: [{ role: "user", content: "Switch it please" }] }, quick, () => {});
    const plan = (await ask("plan")).result as ChatResult;
    expect(plan.change).toMatchObject({ level: "none", tool: null });
    const stack = (await ask("stack")).result as ChatResult;
    expect(stack.change?.level).toBeNull();
    expect(stack.change?.tool?.model).toBe("GPT-5 mini");
  });

  it("report: compares the two approaches on every dimension, in words only", async () => {
    const { result } = await runStage(
      {
        stage: "report",
        idea: IDEA,
        title: "t",
        steps: [
          { name: "Draft", level: "llm", tool: "Claude Haiku 4.5", runsOn: "Amazon Bedrock", personChecks: true, monthly: 22.5, hastyTool: "GPT-5", hastyMonthly: 81 },
          { name: "File it", level: "automation", tool: "Step Functions", runsOn: "AWS", personChecks: false, monthly: 0.01, hastyTool: "An agent", hastyMonthly: 40 },
        ],
        totals: { nex: 197.5, hasty: 256, budget: "$500 to $2,000" },
        compliance: ["GDPR: personal data. Action: strip it."],
        facts: [],
      },
      quick,
      () => {}
    );
    const report = result as ReportResult;
    expect(report.dimensions.map((d) => d.name)).toEqual(REPORT_DIMENSIONS);
    expect(report.verdict).toBe("safeguards");
    // One line per step, by index, and exactly three risks and three stages of the first 30 days.
    expect(report.steps.map((s) => s.index)).toEqual([0, 1]);
    expect(report.steps[1].review).toBe("");
    expect(report.risks).toHaveLength(3);
    expect(report.plan.map((p) => p.when)).toEqual(["Week 1", "Weeks 2–3", "Week 4"]);
  });

  it("scrubs personal details from the idea before any agent sees it", async () => {
    let seen = "";
    const spy: Callers = {
      ...quick,
      structured: async (spec, user, onText) => {
        seen = typeof user === "string" ? user : "";
        return quick.structured(spec, user, onText);
      },
    };
    await runStage({ stage: "split", idea: "Email jane.doe@example.com when invoices are late" }, spy, () => {});
    expect(seen).not.toContain("jane.doe@example.com");
  });
});
