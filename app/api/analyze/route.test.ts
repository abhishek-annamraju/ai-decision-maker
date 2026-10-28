import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnalyzeEvent } from "@/lib/idea/schema";

const post = async (body: unknown, ip = "1.2.3.4") => {
  const { POST } = await import("@/app/api/analyze/route");
  return POST(
    new Request("http://local/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    })
  );
};

const events = async (res: Response): Promise<AnalyzeEvent[]> =>
  (await res.text())
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("POST /api/analyze", () => {
  it("rejects ideas that are too short", async () => {
    const res = await post({ idea: "AI" });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("invalid");
  });

  it("says live analysis is off when no API key is configured", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_FIT_CHECK_FAKE_ANALYSIS", "");
    const res = await post({ idea: "Auto-match supplier invoices to purchase orders" }, "10.0.0.1");
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("not_configured");
  });

  it("streams sub-features, then the analysis (fixture mode)", async () => {
    vi.stubEnv("AI_FIT_CHECK_FAKE_ANALYSIS", "1");
    vi.stubEnv("AI_FIT_CHECK_FAKE_DELAY_MS", "0");
    const res = await post({ idea: "Auto-match supplier invoices to purchase orders" }, "10.0.0.2");
    expect(res.headers.get("content-type")).toContain("ndjson");
    const ev = await events(res);
    expect(ev.filter((e) => e.type === "feature")).toHaveLength(4);
    expect(ev.filter((e) => e.type === "stage")).toHaveLength(8);
    expect(ev.filter((e) => e.type === "level")).toHaveLength(4);
    const done = ev.at(-1)!;
    expect(done.type).toBe("done");
    if (done.type === "done") expect(done.model).toMatch(/fixture/);
  });

  it("rate-limits a visitor after a burst", async () => {
    vi.stubEnv("AI_FIT_CHECK_FAKE_ANALYSIS", "1");
    vi.stubEnv("AI_FIT_CHECK_FAKE_DELAY_MS", "0");
    const { POST } = await import("@/app/api/analyze/route");
    let last = 0;
    for (let i = 0; i < 9; i++) {
      const res = await POST(
        new Request("http://local/api/analyze", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9" },
          body: JSON.stringify({ idea: "Summarise weekly project status reports" }),
        })
      );
      last = res.status;
      await res.text();
    }
    expect(last).toBe(429);
  });
});
