import { afterEach, describe, expect, it } from "vitest";
import { adminCookie, isAdmin, keyMatches, keyToken } from "@/lib/visits/key";
import { applyPing, memoryStore, postgresStore, type NewVisit, type Store } from "@/lib/visits/store";
import { ViewClock } from "@/lib/visits/track";
import { buildView, device, ideaKey, statusOf, type IdeaEvent, type VisitRecord } from "@/lib/visits/view";

const T0 = Date.parse("2026-10-20T10:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/141.0 Safari/537.36";

const visit = (over: Partial<VisitRecord> = {}): VisitRecord => ({
  view_id: crypto.randomUUID(),
  session_id: "tab-aaaaaaaa",
  at: iso(T0),
  ip: "1.2.3.4",
  country: "US",
  city: "Herndon",
  path: "/",
  referrer: null,
  user_agent: UA,
  active_ms: 30_000,
  last_ping_at: iso(T0 + 30_000),
  ping_seq: 2,
  hidden: false,
  ended_at: null,
  end_reason: null,
  demo: null,
  ...over,
});

describe("timing a page view", () => {
  it("counts time only while the page is in view, and each demo step's time", () => {
    const c = new ViewClock(0, true);
    c.setDemo({ step: 1, title: "Step 1", total: 6, playing: true, done: false }, 0);
    c.tick(10_000);
    c.setVisible(false, 12_000);
    c.tick(50_000); // in a background tab: not counted
    c.setVisible(true, 50_000);
    c.setDemo({ step: 2, title: "Step 2", total: 6, playing: false, done: false }, 50_000);
    c.tick(55_000);
    const s = c.snapshot();
    expect(s.activeMs).toBe(17_000);
    expect(s.demo).toMatchObject({ watchedMs: 17_000, playingMs: 12_000, furthest: 2, current: 2 });
    expect(s.demo!.steps).toEqual([
      { n: 1, title: "Step 1", ms: 12_000 },
      { n: 2, title: "Step 2", ms: 5_000 },
    ]);
  });

  it("ignores a long gap, like a sleeping laptop", () => {
    const c = new ViewClock(0, true);
    c.tick(10 * 60_000);
    expect(c.activeMs).toBe(30_000);
  });
});

describe("signals", () => {
  const v = visit({ active_ms: 10_000, ping_seq: 3, hidden: false });

  it("never counts more time than the page has been open", () => {
    expect(applyPing(v, { view: v.view_id, seq: 4, activeMs: 999_999, hidden: false }, T0 + 60_000).active_ms).toBe(65_000);
  });

  it("lets a late, older signal add time but not change the state", () => {
    const late = applyPing(v, { view: v.view_id, seq: 1, activeMs: 20_000, hidden: true }, T0 + 60_000);
    expect(late.active_ms).toBe(20_000);
    expect(late.hidden).toBe(false);
    expect(late.ping_seq).toBe(3);
  });

  it("keeps the first way a view ended", () => {
    const moved = applyPing(v, { view: v.view_id, seq: 4, activeMs: 11_000, hidden: false, end: "moved" }, T0 + 60_000);
    const again = applyPing(moved, { view: v.view_id, seq: 5, activeMs: 11_000, hidden: false, end: "closed" }, T0 + 70_000);
    expect(again.end_reason).toBe("moved");
    expect(again.ended_at).toBe(moved.ended_at);
  });

  it("works out how a view stands from its last signal", () => {
    expect(statusOf(visit({ last_ping_at: iso(T0) }), T0 + 20_000)).toBe("here");
    expect(statusOf(visit({ last_ping_at: iso(T0), hidden: true }), T0 + 120_000)).toBe("background");
    expect(statusOf(visit({ last_ping_at: iso(T0) }), T0 + 120_000)).toBe("lost");
    expect(statusOf(visit({ ended_at: iso(T0), end_reason: "closed" }), T0 + 5_000)).toBe("closed");
  });
});

describe("the admin view", () => {
  const idea = (stage: IdeaEvent["stage"], ok = true, at = T0, text = "Flag projects at risk"): IdeaEvent => ({
    at: iso(at),
    ip: "1.2.3.4",
    key: ideaKey(text),
    idea: text,
    title: stage === "split" ? "Project health" : "",
    stage,
    ok,
    code: ok ? null : "failed",
  });

  it("groups visits by IP and by browser tab, newest first, within the period", () => {
    const visits = [
      visit({ at: iso(T0), path: "/", session_id: "tab-1aaaaaaa" }),
      visit({ at: iso(T0 + 60_000), path: "/idea", session_id: "tab-1aaaaaaa", active_ms: 90_000 }),
      visit({ at: iso(T0 + 120_000), path: "/", ip: "5.6.7.8", city: null, session_id: "tab-2aaaaaaa" }),
      visit({ at: iso(T0 - 10 * 86_400_000), path: "/old" }),
    ];
    const v = buildView(visits, [], 7, T0 + 180_000);
    expect(v.totals).toMatchObject({ views: 3, ips: 2, today: 2 });
    expect(v.visitors.map((r) => r.ip)).toEqual(["5.6.7.8", "1.2.3.4"]);
    expect(v.visitors[1]).toMatchObject({ visits: 2, time_ms: 120_000, device: "Chrome on macOS" });
    expect(v.visitors[1].pages).toEqual(["/", "/idea"]);
    expect(v.sessions.find((s) => s.session_id === "tab-1aaaaaaa")?.pages).toEqual(["/", "/idea"]);
    expect(v.recent.every((r) => r.path !== "/old")).toBe(true);
  });

  it("lists demo views with how far they were watched", () => {
    const demo = { total: 6, steps: [{ n: 1, title: "Step 1", ms: 20_000 }], watchedMs: 20_000, playingMs: 18_000, furthest: 1, current: 1, done: false };
    const v = buildView([visit({ path: "/deltek-demo", demo }), visit({ path: "/" })], [], 7, T0 + 60_000);
    expect(v.demos).toHaveLength(1);
    expect(v.demos[0].demo_name).toBe("AI in project management");
    expect(v.totals).toMatchObject({ demos: 1, avg_demo_ms: 20_000 });
  });

  it("shows how far each idea got, and the funnel across all ideas", () => {
    const events = [
      idea("split", true, T0),
      idea("ask", true, T0 + 1000),
      idea("plan", false, T0 + 2000),
      idea("plan", true, T0 + 3000),
      idea("chat", true, T0 + 4000),
      idea("split", true, T0 + 5000, "Answer RFPs faster"),
    ];
    const v = buildView([], events, 7, T0 + 10_000);
    const first = v.ideas.find((r) => r.key === ideaKey("flag projects  AT risk"))!;
    expect(first).toMatchObject({ furthest: "plan", stages: ["split", "ask", "plan"], chats: 1, failures: 1, title: "Project health" });
    expect(v.funnel.map((f) => f.ideas)).toEqual([2, 1, 1, 0, 0]);
    expect(v.totals).toMatchObject({ ideas: 2, reports: 0, chats: 1 });
  });

  it("names browsers plainly", () => {
    expect(device("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari on iOS");
    expect(device(null)).toBe("unknown");
  });
});

/** The same story against any store: a visit, its signals, an idea, then the admin view. */
async function storeStory(s: Store) {
  const id = crypto.randomUUID();
  const v: NewVisit = { viewId: id, sessionId: "tab-story-1", ip: "9.9.9.9", country: "GB", city: "London", path: "/deltek-demo", referrer: null, userAgent: UA, hidden: false };
  await s.addVisit(v);
  await s.addVisit(v); // the same view twice is one view
  const demo = { total: 6, steps: [{ n: 1, title: "Step 1", ms: 1000 }], watchedMs: 1000, playingMs: 1000, furthest: 1, current: 1, done: false };
  expect(await s.ping({ view: id, seq: 1, activeMs: 2000, hidden: false, demo })).toBe(true);
  expect(await s.ping({ view: crypto.randomUUID(), seq: 1, activeMs: 2000, hidden: false })).toBe(false);
  await s.addIdea({ ip: "9.9.9.9", key: "an idea", idea: "An idea", title: "T", stage: "split", ok: true, code: null });
  const { visits, ideas } = await s.since(7);
  const mine = visits.filter((x) => x.view_id === id);
  expect(mine).toHaveLength(1);
  expect(mine[0]).toMatchObject({ path: "/deltek-demo", ping_seq: 1, hidden: false, demo: { watchedMs: 1000 } });
  expect(mine[0].active_ms).toBeGreaterThan(0);
  expect(ideas.some((e) => e.key === "an idea" && e.ok)).toBe(true);
}

describe("stores", () => {
  it("memory: records visits, signals and ideas", async () => {
    await storeStory(memoryStore());
  });

  // Runs against a real database when TEST_DATABASE_URL is set; skipped otherwise.
  it.skipIf(!process.env.TEST_DATABASE_URL)("postgres: records visits, signals and ideas", async () => {
    await storeStory(postgresStore(process.env.TEST_DATABASE_URL!));
  });
});

describe("the admin key", () => {
  afterEach(() => {
    delete process.env.ADMIN_KEY;
  });
  const req = (cookie?: string) => new Request("http://x/api/admin", { headers: cookie ? { cookie } : {} });

  it("is off, and nothing opens, when no key is set", () => {
    expect(keyMatches("anything")).toBe(false);
    expect(isAdmin(req(`afc_admin=${keyToken("anything")}`))).toBe(false);
  });

  it("opens only for the right key, and the cookie holds a signature, never the key", () => {
    process.env.ADMIN_KEY = "s3cret-key";
    expect(keyMatches("wrong")).toBe(false);
    expect(keyMatches("s3cret-key")).toBe(true);
    const cookie = adminCookie(keyToken("s3cret-key"));
    expect(cookie).not.toContain("s3cret-key");
    expect(cookie).toMatch(/HttpOnly; SameSite=Lax; Max-Age=43200/);
    expect(isAdmin(req(`other=1; ${cookie.split(";")[0]}`))).toBe(true);
    // Changing the key locks every browser out.
    process.env.ADMIN_KEY = "new-key";
    expect(isAdmin(req(cookie.split(";")[0]))).toBe(false);
  });
});
