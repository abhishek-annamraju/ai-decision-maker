import { BACKGROUND_S, DEMO_PAGES, HERE_S, type DemoSummary, type EndReason, type ViewStatus } from "@/lib/visits/track";

/**
 * What /admin shows, worked out from the stored rows. Pure, so the Postgres and in-memory stores give
 * the same answers and the rules are tested once: who visited, by IP and by browser tab, how long
 * each page was in view and how it stands now, how far the demo was watched, and how far each idea
 * got through the six steps.
 */

export const RETENTION_DAYS = 90;

/** One page view as stored. Times are ISO strings. */
export interface VisitRecord {
  view_id: string;
  session_id: string | null;
  at: string;
  ip: string;
  country: string | null;
  city: string | null;
  path: string;
  referrer: string | null;
  user_agent: string | null;
  active_ms: number;
  last_ping_at: string | null;
  ping_seq: number;
  hidden: boolean;
  ended_at: string | null;
  end_reason: EndReason | null;
  demo: DemoSummary | null;
}

/** The planning stages, in the order an idea meets them; "chat" is Ask Nex. */
export const IDEA_STAGES = ["split", "ask", "plan", "stack", "report"] as const;
export type IdeaStage = (typeof IDEA_STAGES)[number] | "chat";
export const STAGE_NAMES: Record<IdeaStage, string> = {
  split: "Sub-steps",
  ask: "Questions",
  plan: "Where AI fits",
  stack: "Tech stack",
  report: "Report",
  chat: "Ask Nex",
};

/** One planning request: which idea, which stage, and whether it worked. */
export interface IdeaEvent {
  at: string;
  ip: string;
  /** The idea, normalised, so the same idea's stages group together. */
  key: string;
  /** As typed, with personal details removed. */
  idea: string;
  title: string;
  stage: IdeaStage;
  ok: boolean;
  /** The error code when it failed. */
  code: string | null;
}

/** The same idea, however it was spaced or capitalised. */
export const ideaKey = (idea: string) => idea.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 400);

/** A short "Chrome on macOS" from a user agent. */
export function device(ua: string | null): string {
  if (!ua) return "unknown";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : /bot|crawl|spider/i.test(ua)
              ? "Bot"
              : "Other";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "other";
  return `${browser} on ${os}`;
}

/** How a page view stands now: ended (and how), still in view, in a background tab, or gone quiet. */
export function statusOf(v: Pick<VisitRecord, "ended_at" | "end_reason" | "hidden" | "last_ping_at" | "at">, now: number): ViewStatus {
  if (v.ended_at) return v.end_reason ?? "closed";
  const age = (now - Date.parse(v.last_ping_at ?? v.at)) / 1000;
  if (!v.hidden && age <= HERE_S) return "here";
  if (v.hidden && age <= BACKGROUND_S) return "background";
  return "lost";
}

export interface VisitorRow {
  ip: string;
  country: string | null;
  city: string | null;
  visits: number;
  first_seen: string;
  last_seen: string;
  pages: string[];
  device: string;
  time_ms: number;
}
export interface VisitRow {
  at: string;
  ip: string;
  path: string;
  country: string | null;
  city: string | null;
  device: string;
  active_ms: number;
  status: ViewStatus;
  last_ping_at: string | null;
  demo: DemoSummary | null;
  demo_name: string | null;
}
export interface SessionRow {
  session_id: string;
  started: string;
  last_seen: string;
  views: number;
  time_ms: number;
  pages: string[];
  ip: string;
  country: string | null;
  city: string | null;
  device: string;
  status: ViewStatus;
  last_ping_at: string | null;
}
export interface IdeaRow {
  key: string;
  idea: string;
  title: string;
  ip: string;
  first_seen: string;
  last_seen: string;
  /** The furthest stage that worked, or null when even the first one failed. */
  furthest: (typeof IDEA_STAGES)[number] | null;
  stages: (typeof IDEA_STAGES)[number][];
  chats: number;
  failures: number;
}

const latest = <T>(xs: T[], pick: (x: T) => string | null) => {
  for (const x of xs) {
    const v = pick(x);
    if (v) return v;
  }
  return null;
};
const byAtDesc = <T extends { at: string }>(a: T, b: T) => b.at.localeCompare(a.at);
const lastSeenOf = (v: VisitRecord) => [v.at, v.last_ping_at, v.ended_at].filter(Boolean).sort().at(-1)!;

/** Everything /admin shows for the last `days` days. Rows outside the period are ignored. */
export function buildView(visitsIn: VisitRecord[], ideasIn: IdeaEvent[], days: number, now = Date.now()) {
  const d = Math.max(1, Math.min(RETENTION_DAYS, Math.round(days) || 7));
  const from = now - d * 86_400_000;
  const dayAgo = now - 86_400_000;
  const visits = visitsIn.filter((v) => Date.parse(v.at) > from).sort(byAtDesc);
  const ideas = ideasIn.filter((e) => Date.parse(e.at) > from).sort(byAtDesc);

  const row = (v: VisitRecord): VisitRow => ({
    at: v.at,
    ip: v.ip,
    path: v.path,
    country: v.country,
    city: v.city,
    device: device(v.user_agent),
    active_ms: v.active_ms,
    status: statusOf(v, now),
    last_ping_at: v.last_ping_at,
    demo: v.demo,
    demo_name: DEMO_PAGES[v.path] ?? null,
  });

  // By IP, most recent first.
  const byIp = new Map<string, VisitRecord[]>();
  for (const v of visits) byIp.set(v.ip, [...(byIp.get(v.ip) ?? []), v]);
  const visitors: VisitorRow[] = [...byIp].map(([ip, vs]) => {
    const counts = new Map<string, number>();
    for (const v of vs) counts.set(v.path, (counts.get(v.path) ?? 0) + 1);
    return {
      ip,
      country: latest(vs, (v) => v.country),
      city: latest(vs, (v) => v.city),
      visits: vs.length,
      first_seen: vs.at(-1)!.at,
      last_seen: vs[0].at,
      pages: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([p]) => p),
      device: device(latest(vs, (v) => v.user_agent)),
      time_ms: vs.reduce((t, v) => t + v.active_ms, 0),
    };
  });

  // By browser tab: pages in the order visited, and how the last one stands.
  const bySession = new Map<string, VisitRecord[]>();
  for (const v of visits) if (v.session_id) bySession.set(v.session_id, [...(bySession.get(v.session_id) ?? []), v]);
  const sessions: SessionRow[] = [...bySession]
    .map(([session_id, vs]) => {
      const last = vs[0];
      return {
        session_id,
        started: vs.at(-1)!.at,
        last_seen: vs.map(lastSeenOf).sort().at(-1)!,
        views: vs.length,
        time_ms: vs.reduce((t, v) => t + v.active_ms, 0),
        pages: [...vs].reverse().map((v) => v.path),
        ip: last.ip,
        country: latest(vs, (v) => v.country),
        city: latest(vs, (v) => v.city),
        device: device(latest(vs, (v) => v.user_agent)),
        status: statusOf(last, now),
        last_ping_at: last.last_ping_at,
      };
    })
    .slice(0, 100);

  // Ideas: each one's stages that worked, furthest first, and how many times Nex was asked about it.
  const byIdea = new Map<string, IdeaEvent[]>();
  for (const e of ideas) byIdea.set(e.key, [...(byIdea.get(e.key) ?? []), e]);
  const ideaRows: IdeaRow[] = [...byIdea].map(([key, es]) => {
    const stages = IDEA_STAGES.filter((s) => es.some((e) => e.stage === s && e.ok));
    return {
      key,
      idea: es[0].idea,
      title: latest(es, (e) => e.title) ?? "",
      ip: es[0].ip,
      first_seen: es.at(-1)!.at,
      last_seen: es[0].at,
      furthest: stages.at(-1) ?? null,
      stages,
      chats: es.filter((e) => e.stage === "chat" && e.ok).length,
      failures: es.filter((e) => !e.ok).length,
    };
  });
  const funnel = IDEA_STAGES.map((stage) => ({ stage, ideas: ideaRows.filter((r) => r.stages.includes(stage)).length }));

  const demoViews = visits.filter((v) => v.path in DEMO_PAGES);
  const watched = demoViews.filter((v) => (v.demo?.watchedMs ?? 0) > 0);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  return {
    days: d,
    totals: {
      views: visits.length,
      ips: byIp.size,
      today: new Set(visits.filter((v) => Date.parse(v.at) > dayAgo).map((v) => v.ip)).size,
      avg_page_ms: avg(visits.map((v) => v.active_ms)),
      demos: watched.length,
      avg_demo_ms: avg(watched.map((v) => v.demo!.watchedMs)),
      ideas: ideaRows.length,
      reports: ideaRows.filter((r) => r.stages.includes("report")).length,
      chats: ideaRows.reduce((t, r) => t + r.chats, 0),
    },
    visitors,
    recent: visits.slice(0, 100).map(row),
    demos: demoViews.slice(0, 100).map(row),
    sessions,
    ideas: ideaRows.slice(0, 200),
    funnel,
  };
}
export type AdminView = ReturnType<typeof buildView>;
