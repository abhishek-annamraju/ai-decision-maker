import { Pool } from "pg";
import { z } from "zod";
import type { Ping } from "@/lib/visits/track";
import { RETENTION_DAYS, type IdeaEvent, type VisitRecord } from "@/lib/visits/view";

/**
 * Where visits and planning requests are kept. With a database URL (DATABASE_URL, or the names
 * Vercel's Neon and Postgres integrations set) they go to Postgres, in two tables this file creates;
 * without one they stay in this server's memory, which is enough to try /admin locally but is lost
 * on restart and not shared between server instances (the admin page says so). Kept for 90 days.
 */

const cap = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null);

/** The visitor's IP and location as the host reports them (Vercel sets the location headers). */
export function visitorFrom(h: Headers) {
  const ip = h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const dec = (v: string | null) => {
    if (!v) return null;
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  return { ip: ip.slice(0, 64), country: cap(h.get("x-vercel-ip-country"), 8), city: cap(dec(h.get("x-vercel-ip-city")), 80), userAgent: cap(h.get("user-agent"), 300) };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isViewId = (s: unknown): s is string => typeof s === "string" && UUID.test(s);
export const isSessionId = (s: unknown): s is string => typeof s === "string" && /^[\w-]{8,64}$/.test(s);

const MAX_MS = 86_400_000;
const ms = z.number().min(0).max(MAX_MS);
const step = z.number().int().min(0).max(40);
/** A signal as it arrives: checked, and capped, before anything is stored. */
export const PingSchema = z.object({
  view: z.string().regex(UUID),
  seq: z.number().int().min(0).max(1_000_000),
  activeMs: ms,
  hidden: z.boolean(),
  end: z.enum(["moved", "closed"]).optional(),
  demo: z
    .object({
      total: z.number().int().min(1).max(40),
      steps: z.array(z.object({ n: step, title: z.string().max(120), ms })).max(40),
      watchedMs: ms,
      playingMs: ms,
      furthest: step,
      current: step.nullable(),
      done: z.boolean(),
    })
    .nullable()
    .optional(),
});

export interface NewVisit {
  viewId: string;
  sessionId: string | null;
  ip: string;
  country: string | null;
  city: string | null;
  path: string;
  referrer: string | null;
  userAgent: string | null;
  hidden: boolean;
}

/**
 * A signal applied to a stored view: time can't exceed how long the page has been open; a signal
 * older than one already stored only adds time; the first end is kept. Shared by both stores.
 */
export function applyPing(v: VisitRecord, p: Ping, now: number): VisitRecord {
  const open = now - Date.parse(v.at) + 5000;
  const active = Math.round(Math.min(p.activeMs, open));
  const cut = (x: number) => Math.round(Math.min(x, active));
  const demo = p.demo
    ? {
        ...p.demo,
        watchedMs: cut(p.demo.watchedMs),
        playingMs: cut(Math.min(p.demo.playingMs, p.demo.watchedMs)),
        steps: p.demo.steps.map((s) => ({ n: s.n, title: s.title.slice(0, 120), ms: cut(s.ms) })),
      }
    : null;
  const newer = p.seq > v.ping_seq;
  const at = new Date(now).toISOString();
  return {
    ...v,
    active_ms: Math.max(v.active_ms, active),
    last_ping_at: at,
    hidden: newer ? p.hidden : v.hidden,
    demo: newer && demo ? demo : v.demo,
    ended_at: p.end ? (v.ended_at ?? at) : v.ended_at,
    end_reason: v.end_reason ?? p.end ?? null,
    ping_seq: Math.max(v.ping_seq, p.seq),
  };
}

export interface Store {
  kind: "postgres" | "memory";
  addVisit(v: NewVisit): Promise<void>;
  /** False when there's no such view, or it is more than a day old. */
  ping(p: Ping): Promise<boolean>;
  addIdea(e: Omit<IdeaEvent, "at">): Promise<void>;
  /** Everything from the last `days` days; anything past the retention period is cleared first. */
  since(days: number): Promise<{ visits: VisitRecord[]; ideas: IdeaEvent[] }>;
}

// ------------------------------------------------------------------ memory
const MEMORY_MAX = 20_000;

export function memoryStore(clock = () => Date.now()): Store {
  const visits = new Map<string, VisitRecord>();
  const ideas: IdeaEvent[] = [];
  const prune = () => {
    const cutoff = clock() - RETENTION_DAYS * 86_400_000;
    for (const [id, v] of visits) if (Date.parse(v.at) < cutoff || visits.size > MEMORY_MAX) visits.delete(id);
    while (ideas.length && (Date.parse(ideas[0].at) < cutoff || ideas.length > MEMORY_MAX)) ideas.shift();
  };
  return {
    kind: "memory",
    async addVisit(v) {
      if (visits.has(v.viewId)) return;
      visits.set(v.viewId, {
        view_id: v.viewId,
        session_id: v.sessionId,
        at: new Date(clock()).toISOString(),
        ip: v.ip,
        country: v.country,
        city: v.city,
        path: v.path,
        referrer: v.referrer,
        user_agent: v.userAgent,
        active_ms: 0,
        last_ping_at: new Date(clock()).toISOString(),
        ping_seq: 0,
        hidden: v.hidden,
        ended_at: null,
        end_reason: null,
        demo: null,
      });
      if (visits.size > MEMORY_MAX) prune();
    },
    async ping(p) {
      const v = visits.get(p.view);
      if (!v || clock() - Date.parse(v.at) > 86_400_000) return false;
      visits.set(p.view, applyPing(v, p, clock()));
      return true;
    },
    async addIdea(e) {
      ideas.push({ ...e, at: new Date(clock()).toISOString() });
      if (ideas.length > MEMORY_MAX) prune();
    },
    async since(days) {
      prune();
      const from = clock() - days * 86_400_000;
      return { visits: [...visits.values()].filter((v) => Date.parse(v.at) > from), ideas: ideas.filter((e) => Date.parse(e.at) > from) };
    },
  };
}

// ------------------------------------------------------------------ postgres
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_PRISMA_URL || null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS afc_visits (
  view_id uuid PRIMARY KEY,
  session_id text,
  at timestamptz NOT NULL DEFAULT now(),
  ip text NOT NULL,
  country text,
  city text,
  path text NOT NULL,
  referrer text,
  user_agent text,
  active_ms integer NOT NULL DEFAULT 0,
  last_ping_at timestamptz,
  ping_seq integer NOT NULL DEFAULT 0,
  hidden boolean NOT NULL DEFAULT false,
  ended_at timestamptz,
  end_reason text,
  demo jsonb
);
CREATE INDEX IF NOT EXISTS afc_visits_at ON afc_visits (at);
CREATE TABLE IF NOT EXISTS afc_ideas (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  ip text NOT NULL,
  key text NOT NULL,
  idea text NOT NULL,
  title text NOT NULL DEFAULT '',
  stage text NOT NULL,
  ok boolean NOT NULL,
  code text
);
CREATE INDEX IF NOT EXISTS afc_ideas_at ON afc_ideas (at);`;

export function postgresStore(url: string): Store {
  const pool = new Pool({
    connectionString: url,
    max: process.env.VERCEL ? 3 : 5,
    ssl: /sslmode=require|neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined,
  });
  let ready: Promise<unknown> | null = null;
  const q = async <T extends object = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
    ready ??= pool.query(SCHEMA).catch((e) => {
      ready = null;
      throw e;
    });
    await ready;
    return (await pool.query(sql, params)).rows as T[];
  };
  const iso = (t: Date | string | null) => (t === null ? null : new Date(t).toISOString());
  return {
    kind: "postgres",
    async addVisit(v) {
      await q(
        `INSERT INTO afc_visits (view_id, session_id, ip, country, city, path, referrer, user_agent, last_ping_at, hidden)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now(), $9) ON CONFLICT (view_id) DO NOTHING`,
        [v.viewId, v.sessionId, v.ip, v.country, v.city, v.path.slice(0, 300), cap(v.referrer, 300), v.userAgent, v.hidden]
      );
    },
    async ping(p) {
      // Read, apply the same rules as the memory store, and write back the newest state.
      const [row] = await q<VisitRecord & { now: Date }>(`SELECT *, now() AS now FROM afc_visits WHERE view_id = $1 AND at > now() - interval '1 day'`, [p.view]);
      if (!row) return false;
      const v = applyPing({ ...row, at: iso(row.at)!, last_ping_at: iso(row.last_ping_at), ended_at: iso(row.ended_at) }, p, new Date(row.now).getTime());
      await q(
        // Every SET reads the row as it was, so a late, older signal only adds time (as in applyPing).
        `UPDATE afc_visits SET active_ms = GREATEST(active_ms, $2), last_ping_at = now(),
           hidden = CASE WHEN $7 > ping_seq THEN $3 ELSE hidden END,
           demo = CASE WHEN $7 > ping_seq AND $4::jsonb IS NOT NULL THEN $4::jsonb ELSE demo END,
           ended_at = CASE WHEN $5::boolean THEN COALESCE(ended_at, now()) ELSE ended_at END, end_reason = COALESCE(end_reason, $6::text),
           ping_seq = GREATEST(ping_seq, $7)
         WHERE view_id = $1`,
        [p.view, v.active_ms, p.hidden, v.demo ? JSON.stringify(v.demo) : null, !!p.end, p.end ?? null, p.seq]
      );
      return true;
    },
    async addIdea(e) {
      await q(`INSERT INTO afc_ideas (ip, key, idea, title, stage, ok, code) VALUES ($1, $2, $3, $4, $5, $6, $7)`, [e.ip, e.key, e.idea, e.title, e.stage, e.ok, e.code]);
    },
    async since(days) {
      await q(`DELETE FROM afc_visits WHERE at < now() - make_interval(days => $1)`, [RETENTION_DAYS]);
      await q(`DELETE FROM afc_ideas WHERE at < now() - make_interval(days => $1)`, [RETENTION_DAYS]);
      const visits = await q<VisitRecord>(`SELECT * FROM afc_visits WHERE at > now() - make_interval(days => $1) ORDER BY at DESC LIMIT 20000`, [days]);
      const ideas = await q<IdeaEvent>(`SELECT at, ip, key, idea, title, stage, ok, code FROM afc_ideas WHERE at > now() - make_interval(days => $1) ORDER BY at DESC LIMIT 20000`, [days]);
      return {
        visits: visits.map((v) => ({ ...v, at: iso(v.at)!, last_ping_at: iso(v.last_ping_at), ended_at: iso(v.ended_at) })),
        ideas: ideas.map((e) => ({ ...e, at: iso(e.at)! })),
      };
    },
  };
}

declare global {
  var __afcStore: Store | undefined;
}

/** The store for this server: Postgres when a database URL is set, otherwise memory. */
export function store(): Store {
  if (!globalThis.__afcStore) {
    const url = databaseUrl();
    globalThis.__afcStore = url ? postgresStore(url) : memoryStore();
  }
  return globalThis.__afcStore;
}
