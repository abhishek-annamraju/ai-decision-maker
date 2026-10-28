import { afterEach, describe, expect, it, vi } from "vitest";
import { factsFrom } from "@/lib/flow/questions";
import type { AskResult, NexEvent, PlanResult, SplitResult, StackResult } from "@/lib/flow/schema";

const IDEA = "Answer RFP and security questionnaires faster";

const post = async (body: unknown, ip = "1.2.3.4") => {
  const { POST } = await import("@/app/api/nex/route");
  return POST(
    new Request("http://local/api/nex", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    })
  );
};

const events = async (res: Response): Promise<NexEvent[]> =>
  (await res.text())
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

const done = <T,>(ev: NexEvent[]) => {
  const last = ev.at(-1)!;
  if (last.type !== "done") throw new Error(`expected done, got ${JSON.stringify(last)}`);
  return last.result as T;
};

const fixture = () => {
  vi.stubEnv("AI_FIT_CHECK_FAKE_ANALYSIS", "1");
  vi.stubEnv("AI_FIT_CHECK_FAKE_DELAY_MS", "0");
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("POST /api/nex", () => {
  it("rejects ideas that are too short", async () => {
    const res = await post({ stage: "split", idea: "AI" });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("invalid");
  });

  it("rejects an unknown stage", async () => {
    const res = await post({ stage: "everything", idea: IDEA });
    expect(res.status).toBe(400);
  });

  it("says live planning is off when no API key is configured", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_FIT_CHECK_FAKE_ANALYSIS", "");
    const res = await post({ stage: "split", idea: IDEA }, "10.0.0.1");
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("not_configured");
  });

  it("runs the four stages end to end (fixture mode)", async () => {
    fixture();
    const splitEv = await events(await post({ stage: "split", idea: IDEA }, "10.0.0.2"));
    const split = done<SplitResult>(splitEv);
    expect(splitEv.filter((e) => e.type === "item")).toHaveLength(split.steps.length);

    const steps = split.steps.filter((s) => s.core).map(({ name, detail }) => ({ name, detail }));
    const askEv = await events(await post({ stage: "ask", idea: IDEA, title: split.title, steps }, "10.0.0.2"));
    const { questions } = done<AskResult>(askEv);
    expect(askEv.filter((e) => e.type === "item").map((e) => e.type === "item" && e.label)).toEqual(questions.map((q) => q.ask));
    const facts = factsFrom(questions, questions.map((q) => q.suggested));

    const planEv = await events(await post({ stage: "plan", idea: IDEA, title: split.title, steps, facts }, "10.0.0.2"));
    const plan = done<PlanResult>(planEv);
    expect(plan.steps).toHaveLength(steps.length);
    expect(planEv.filter((e) => e.type === "item").map((e) => e.type === "item" && e.label)).toEqual(plan.steps.map((s) => s.level));

    const stackEv = await events(
      await post(
        {
          stage: "stack",
          idea: IDEA,
          title: split.title,
          steps: steps.map((s, i) => ({ ...s, level: plan.steps[i].level, personChecks: plan.steps[i].personChecks })),
          facts,
        },
        "10.0.0.2"
      )
    );
    expect(stackEv.some((e) => e.type === "search")).toBe(true);
    const stack = done<StackResult>(stackEv);
    expect(stack.items.map((it) => it.index)).toEqual(plan.steps.flatMap((s, i) => (["ml", "llm", "agent"].includes(s.level) ? [i] : [])));
  });

  it("rate-limits a visitor after a burst", async () => {
    fixture();
    let last = 0;
    for (let i = 0; i < 33; i++) {
      const res = await post({ stage: "split", idea: IDEA }, "9.9.9.9");
      last = res.status;
      await res.text();
    }
    expect(last).toBe(429);
  });
});
